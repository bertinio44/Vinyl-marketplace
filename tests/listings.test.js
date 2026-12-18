const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const createServer = require('../src/httpServer');
const WebSocket = require('ws');

const data = { vinyl: { title: 'Blue', artist: 'Joni Mitchell' }, price: 1800, condition: 'NM' };

const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const { connectDatabase } = require('../src/config/database');
const User = require('../src/models/User');
const Listing = require('../src/models/Listing');

const dbName = 'vinyl_test_' + randomUUID();
const uri = 'mongodb://127.0.0.1:27017/' + dbName;
const jwt = require('jsonwebtoken');
process.env.JWT_SECRET = randomUUID();
process.env.JWT_EXPIRES_IN = '1h';
let seller, other, sellerToken, otherToken;
const password = randomUUID();

before(async () => {
  await connectDatabase(uri);
  const request = await setup();
  async function account(username) {
    const credentials = { email: username + '@example.invalid', password };
    const user = await request('POST', '/auth/register', 201, { username, ...credentials });
    assert.deepEqual(Object.keys(user).sort(), ['email', 'id', 'username']);
    const { token } = await request('POST', '/auth/login', 200, credentials);
    return [user, token];
  }
  [seller, sellerToken] = await account('Seller');
  [other, otherToken] = await account('Other');
});

beforeEach(async () => {
  assert.equal(mongoose.connection.name, dbName);
  await Listing.deleteMany({});
  await Listing.create({ ...data, sellerId: other.id });
});

after(async () => {
  if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
});

async function setup(t) {
  const server = createServer().listen(0, '127.0.0.1');
  if (t) t.after(() => server.shutdown());
  else after(() => server.shutdown());
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/v1`;
  const request = async (method, path, status, body, token = sellerToken) => {
    if (!path.startsWith('/auth/') && !path.startsWith('/users/')) path = '/listings' + path;
    const response = await fetch(url + path, {
      method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(body),
    });
    if (status === null) return response.status;
    assert.equal(response.status, status, method + ' ' + path + ' returned ' + response.status);
    if (status === 204) return assert.equal(await response.text(), '');
    const result = await response.json();
    if (status >= 400) assert.ok(result.error.code);
    return result;
  };
  request.exportUrl = url + '/users/me/listings.csv';
  request.wsUrl = url.replace('http:', 'ws:') + '/ws';
  return request;
}

test('create, read, update nested fields and withdraw', async t => {
  const request = await setup(t);
  const item = await request('POST', '', 201, data);
  const path = '/' + item.id;
  assert.deepEqual(await request('GET', path, 200), item);
  const updated = await request('PATCH', path, 200, { vinyl: { title: 'New' } });
  assert.deepEqual(updated.vinyl, { title: 'New', artist: data.vinyl.artist });
  await request('PATCH', path, 400, { status: 'sold' });
  assert.deepEqual((await request('GET', '', 200))[0], updated);
  await request('DELETE', path, 204);
  await request('GET', path, 404);
  assert.equal((await request('GET', '', 200)).length, 1);
});

test('reject changes to another seller’s listing', async t => {
  const request = await setup(t);
  const [sample] = await request('GET', '', 200);
  await request('PATCH', '/' + sample.id, 403, { price: 100 });
  await request('DELETE', '/' + sample.id, 403);
});

test('reject invalid identifiers, fields and prices', async t => {
  const request = await setup(t);
  await request('GET', '/bad', 400);
  await request('GET', '/' + 'f'.repeat(24), 404);
  for (const change of [{ price: 0 }, { price: 1.5 }, { sellerId: 'other' }, { vinyl: {} },
    { vinyl: { ...data.vinyl, $set: {} } }, { condition: 'bad' }]) {
    await request('POST', '', 400, { ...data, ...change });
  }
});

test('normalized email is unique and credentials are excluded by default', async () => {
  await assert.rejects(User.create({ username: 'Copy', email: ' OTHER@example.invalid ', passwordHash: '!' }),
    { code: 11000 });
  assert.equal((await User.findById(other.id)).passwordHash, undefined);
});

test('sold listing remains public without buyer details and cannot be changed', async t => {
  const request = await setup(t);
  const item = await Listing.create({ ...data, sellerId: seller.id, status: 'sold',
    purchase: { buyerId: other.id, amount: data.price } });
  const path = '/' + item.id;
  assert.equal((await request('GET', path, 200)).purchase, undefined);
  assert.equal((await request('GET', '', 200)).length, 1);
  await request('PATCH', path, 409, { price: 2500 });
  await request('DELETE', path, 409);
});

test('independent edits survive reconnection', async t => {
  const request = await setup(t);
  const item = await request('POST', '', 201, data);
  const path = '/' + item.id;
  await Promise.all([
    request('PATCH', path, 200, { vinyl: { title: 'Edited' } }),
    request('PATCH', path, 200, { vinyl: { genre: 'Folk' } }),
  ]);
  await mongoose.disconnect();
  await connectDatabase(uri);
  const second = await setup(t);
  assert.deepEqual((await second('GET', path, 200)).vinyl,
    { ...data.vinyl, title: 'Edited', genre: 'Folk' });
});

test('authentication, validation and private profile', async t => {
  const request = await setup(t);
  assert.deepEqual(await request('GET', '/auth/me', 200), seller);
  const email = seller.email;
  const stored = await User.findById(seller.id).select('+passwordHash');
  assert.match(stored.passwordHash, /^\$2[ab]\$12\$/);
  for (const change of [{ email: 'bad' }, { password: 'é'.repeat(37) }, { username: ' ' }, { role: 'admin' }]) {
    await request('POST', '/auth/register', 400, { username: 'New', email, password, ...change });
  }
  await request('POST', '/auth/login', 400, { email, password: { $ne: null } });
  const denied = await request('POST', '/auth/login', 401, { email, password: 'incorrect' });
  assert.deepEqual(await request('POST', '/auth/login', 401, { email: 'missing@example.org', password }), denied);
  const expired = jwt.sign({}, process.env.JWT_SECRET, { subject: seller.id, expiresIn: -1 });
  const forged = jwt.sign({}, randomUUID(), { subject: seller.id, expiresIn: '1h' });
  for (const token of [null, 'bad', expired, forged]) {
    await request('GET', '/auth/me', 401, undefined, token);
    await request('POST', '', 401, data, token);
  }
  const [sample] = await request('GET', '', 200, undefined, null);
  await request('GET', '/' + sample.id, 200, undefined, null);
  await request('PATCH', '/' + sample.id, 401, data, null);
  await request('DELETE', '/' + sample.id, 401, undefined, null);
  await request('POST', '/' + sample.id + '/purchase', 401, undefined, null);
});

test('concurrent registration yields one account', async t => {
  const request = await setup(t);
  const results = await Promise.all(['One@example.org', ' one@example.org '].map(email =>
    request('POST', '/auth/register', null, { email, username: 'One', password })));
  assert.deepEqual(results.sort(), [201, 409]);
});

test('only one purchase succeeds and histories remain private', async t => {
  const request = await setup(t);
  const item = await request('POST', '', 201, data);
  const path = '/' + item.id + '/purchase';
  await request('POST', path, 403);
  await request('POST', path, 400, { amount: 1 }, otherToken);
  const buy = () => request('POST', path, null, undefined, otherToken);
  assert.deepEqual((await Promise.all([buy(), buy()])).sort(), [201, 409]);
  assert.equal(await buy(), 409);
  const [sold] = await request('GET', '/users/me/listings', 200);
  assert.equal(sold.purchase.amount, data.price);
  assert.equal(sold.purchase.buyerId, undefined);
  const receipts = await request('GET', '/users/me/purchases', 200, undefined, otherToken);
  assert.deepEqual(receipts, [{ listingId: item.id, ...sold.purchase }]);
  assert.deepEqual(await request('GET', '/users/me/purchases', 200), []);
  const stored = await Listing.findById(item.id);
  assert.equal(stored.purchase.buyerId.toString(), other.id);
  assert.equal(stored.status, 'sold');
});

test('purchase competing with price update or withdrawal preserves invariants', async t => {
  const request = await setup(t);
  for (const method of ['PATCH', 'DELETE']) {
    const item = await request('POST', '', 201, data);
    const path = '/' + item.id;
    const [buy, edit] = await Promise.all([
      request('POST', path + '/purchase', null, undefined, otherToken),
      request(method, path, null, method === 'PATCH' ? { price: 2200 } : undefined),
    ]);
    const result = await Listing.findById(item.id);
    if (buy === 201) {
      assert.equal(result.status, 'sold');
      assert.equal(result.price, result.purchase.amount);
      assert.equal(result.price, edit === 200 ? 2200 : data.price);
      assert.ok(edit === 409 || (method === 'PATCH' && edit === 200));
    } else {
      assert.equal(result.purchase, null);
      assert.deepEqual([buy, edit], method === 'PATCH' ? [409, 200] : [404, 204]);
    }
  }
});

async function subscribe(t, url, token) {
  const client = new WebSocket(url, { headers: { Authorization: 'Bearer ' + token } });
  t.after(() => client.terminate());
  await once(client, 'open');
  return client;
}

test('WebSocket rejects missing, expired and forged credentials and user-selected subscriptions', async t => {
  const { wsUrl } = await setup(t);
  const expired = jwt.sign({}, process.env.JWT_SECRET, { subject: seller.id, expiresIn: -1 });
  for (const token of [null, expired, 'invalid']) {
    const client = new WebSocket(wsUrl, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
    await assert.rejects(once(client, 'open'), /401/);
  }
  await assert.rejects(subscribe(t, wsUrl + '?userId=' + seller.id, otherToken), /404/);
});

test('only seller connections receive one persisted sale, including concurrent purchases', { timeout: 8000 }, async t => {
  const request = await setup(t);
  const clients = await Promise.all([sellerToken, sellerToken, otherToken].map(token =>
    subscribe(t, request.wsUrl, token)));
  const messages = clients.map(client => {
    const received = [];
    client.on('message', raw => received.push(JSON.parse(raw)));
    return received;
  });
  const item = await request('POST', '', 201, data);
  const path = '/' + item.id + '/purchase';
  const persisted = once(clients[0], 'message').then(() => Listing.findById(item.id));
  await request('POST', path, 403);
  const buy = () => request('POST', path, null, undefined, otherToken);
  assert.deepEqual((await Promise.all([buy(), buy()])).sort(), [201, 409]);
  const sold = await persisted;
  assert.equal(sold.status, 'sold');
  // A pong follows any previously queued frames on the same connection.
  await Promise.all(clients.map(client => {
    const pong = once(client, 'pong');
    client.ping();
    return pong;
  }));
  const event = { event: 'listing:sold', data: { listingId: item.id, status: 'sold',
    amount: item.price, purchasedAt: sold.purchase.purchasedAt.toISOString() } };
  assert.deepEqual(messages, [[event], [event], []]);
});

test('an expired WebSocket closes and an offline seller can retrieve the sale', { timeout: 8000 }, async t => {
  const request = await setup(t);
  const token = jwt.sign({}, process.env.JWT_SECRET, { subject: seller.id, expiresIn: '2s' });
  const socket = await subscribe(t, request.wsUrl, token);
  const [code] = await once(socket, 'close');
  assert.equal(code, 1008);
  const item = await request('POST', '', 201, data);
  const receipt = await request('POST', '/' + item.id + '/purchase', 201, undefined, otherToken);
  const [sold] = await request('GET', '/users/me/listings', 200);
  assert.equal(sold.purchase.purchasedAt, receipt.purchasedAt);
});

test('WebSocket receives a normal server shutdown frame', { timeout: 5000 }, async t => {
  const server = createServer().listen(0, '127.0.0.1');
  t.after(() => {
    if (server.listening) server.shutdown();
  });
  await once(server, 'listening');
  const url = `ws://127.0.0.1:${server.address().port}/api/v1/ws`;
  const client = await subscribe(t, url, sellerToken);
  const closed = once(client, 'close');
  server.shutdown();
  assert.equal((await closed)[0], 1001);
});

test('CSV export requires a valid identity and a single supported filter', async t => {
  const request = await setup(t);
  const path = '/users/me/listings.csv';
  await request('GET', path, 401, undefined, null);
  await request('GET', path, 401, undefined, 'invalid');
  for (const query of ['status=deleted', 'status=sold&status=available', 'sellerId=' + other.id, 'status[$ne]=sold']) {
    await request('GET', path + '?' + query, 400);
  }
  const response = await fetch(request.exportUrl, { headers: { Authorization: 'Bearer ' + sellerToken } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/csv; charset=utf-8$/i);
  assert.match(response.headers.get('content-disposition'), /^attachment; filename=(?:listings\.csv|"listings\.csv")$/);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.equal(await response.text(), 'listingId,title,artist,condition,status,priceCents,amountCents,purchasedAt\r\n');
});

test('CSV export isolates sellers, filters sales and escapes spreadsheet cells', async t => {
  const request = await setup(t);
  const available = await request('POST', '', 201, {
    ...data, vinyl: { title: 'Été, "live"\nParis', artist: '=1+2' },
  });
  const sold = await request('POST', '', 201, data);
  const receipt = await request('POST', '/' + sold.id + '/purchase', 201, undefined, otherToken);
  const removed = await request('POST', '', 201, data);
  await request('DELETE', '/' + removed.id, 204);

  async function download(query = '') {
    const response = await fetch(request.exportUrl + query, { headers: { Authorization: 'Bearer ' + sellerToken } });
    assert.equal(response.status, 200);
    return (await response.text()).split('\r\n').slice(1, -1);
  }
  const sale = `"${sold.id}","Blue","Joni Mitchell","NM","sold","1800","1800","${receipt.purchasedAt}"`;
  const unsold = `"${available.id}","Été, ""live""\nParis","'=1+2","NM","available","1800","",""`;
  assert.deepEqual(await download('?status=sold'), [sale]);
  assert.deepEqual(await download('?status=available'), [unsold]);
  assert.deepEqual((await download()).sort(), [sale, unsold].sort());
});

test('CSV streams multiple MongoDB batches without missing or repeating a listing', async t => {
  const request = await setup(t);
  const items = await Listing.insertMany(Array.from({ length: 205 }, () => ({ ...data, sellerId: seller.id })));
  const response = await fetch(request.exportUrl, { headers: { Authorization: 'Bearer ' + sellerToken } });
  assert.equal(response.status, 200);
  const rows = (await response.text()).split('\r\n').slice(1, -1);
  assert.deepEqual(rows.map(row => row.split('"')[1]).sort(), items.map(item => item.id).sort());
});

test('catalog filters by artist, genre and inclusive price', async t => {
  const request = await setup(t);
  const vinyl = { title: 'One', artist: 'Daft Punk', genre: 'House' };
  const publish = (price, changes = {}) => request('POST', '', 201, {
    ...data, price, vinyl: { ...vinyl, ...changes },
  });
  const hit = await publish(2500);
  await publish(2501);
  await publish(2400, { genre: 'Pop' });
  await publish(2300, { artist: 'Other' });
  const path = '?artist=Daft%20Punk&genre=House&maxPrice=2500';
  const items = await request('GET', path, 200, undefined, null);
  assert.deepEqual(items.map(item => item.id), [hit.id]);
  assert.equal('purchase' in items[0], false);
  const empty = await request('GET', '?artist=Unknown', 200, undefined, null);
  assert.deepEqual(empty, []);
});
test('catalog excludes both sold and withdrawn items', async t => {
  const request = await setup(t);
  const vinyl = { title: 'Private', artist: 'Scoped' };
  const publish = () => request('POST', '', 201, { ...data, vinyl });
  const sold = await publish();
  const removed = await publish();
  await request('POST', '/' + sold.id + '/purchase', 201,
    undefined, otherToken);
  await request('DELETE', '/' + removed.id, 204);
  const items = await request('GET', '?artist=Scoped', 200, undefined, null);
  assert.deepEqual(items, []);
});

test('catalog paginates equal prices in stable id order', async t => {
  const request = await setup(t);
  const records = [];
  for (const price of [2000, 1000, 1000, 3000]) {
    const record = await request('POST', '', 201, {
      ...data, price, vinyl: { title: 'Test', artist: 'Sorted' },
    });
    records.push(record);
  }
  records.sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
  const ids = records.map(record => record.id);
  const base = '?artist=Sorted&sort=price&order=';
  async function read(params) {
    const rows = await request('GET', base + params, 200, undefined, null);
    return rows.map(row => row.id);
  }
  assert.deepEqual(await read('asc&limit=1'), ids.slice(0, 1));
  assert.deepEqual(await read('asc&limit=1&page=2'), ids.slice(1, 2));
  assert.deepEqual(await read('asc&limit=2&page=2'), ids.slice(2));
  assert.deepEqual(await read('asc&limit=2&page=3'), []);
  assert.deepEqual(await read('desc'), [...ids].reverse());
});
test('catalog returns HTTP 400 for invalid search parameters', async t => {
  const request = await setup(t);
  for (const query of [
    'limit=0', 'page=1&page=2', 'artist=%20', 'sort=buyerId',
    'status=sold', 'price%5B%24ne%5D=1', 'maxPrice=-5',
  ]) {
    const result = await request('GET', '?' + query, 400, undefined, null);
    assert.equal(result.error.code, 'INVALID_QUERY');
  }
});
