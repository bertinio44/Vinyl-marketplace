const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { io } = require('socket.io-client');
const createServer = require('../src/httpServer');
const { connectDatabase } = require('../src/config/database');
const User = require('../src/models/User');
const Listing = require('../src/models/Listing');
const Message = require('../src/models/Message');

test('Socket.IO private rooms, REST permissions and persistent history', { timeout: 30000 }, async t => {
  const db = 'vinyl_test_' + randomUUID();
  const uri = 'mongodb://127.0.0.1:27017/' + db;
  process.env.JWT_SECRET = randomUUID();
  let server, base;
  async function start() {
    await connectDatabase(uri);
    server = createServer().listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port;
  }
  t.after(async () => {
    if (server?.listening) await server.shutdown();
    if (mongoose.connection.name === db && mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
    }
    await mongoose.disconnect();
  });
  await start();
  assert.equal((await fetch(base + '/health')).status, 200);
  assert.match(await (await fetch(base + '/chat/')).text(), /socket.io.js/);
  async function account(username) {
    const user = await User.create({ username, email: username + '@example.invalid', passwordHash: '!' });
    const token = jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, expiresIn: '1h' });
    const socket = io(base, { auth: { token }, reconnection: false });
    t.after(() => socket.disconnect());
    await once(socket, 'connect');
    return { id: user.id, token, socket, join: id => socket.timeout(3000).emitWithAck('join_room', id) };
  }
  async function api(actor, path, status, body) {
    const response = await fetch(base + '/api/v1/chats' + path, {
      method: body ? 'POST' : 'GET', body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + actor?.token },
    });
    assert.ok([status].flat().includes(response.status), path + ' returned ' + response.status);
    return response.json();
  }
  const seller = await account('Seller');
  const a = await account('Alice');
  const b = await account('Bob');
  const item = await Listing.create({ sellerId: seller.id, vinyl: { title: 'Blue', artist: 'Joni' },
    price: 1800, condition: 'NM' });
  const body = { listingId: item.id };
  await api(null, '', 401);
  await api(seller, '', 403, body);
  await api(a, '', 400, { ...body, sellerId: b.id });
  const open = () => api(a, '', [200, 201], body);
  const [chat, duplicate] = await Promise.all([open(), open()]);
  assert.equal(chat.id, duplicate.id);
  await api(a, '', 200, body);
  const second = await api(b, '', 201, body);
  assert.notEqual(chat.id, second.id);
  assert.equal((await api(seller, '', 200)).length, 2);
  assert.equal((await api(b, '', 200)).length, 1);
  const path = '/' + chat.id + '/messages';
  await api(b, path, 403);
  await api(b, path, 403, { text: 'forbidden' });
  await api(a, '/bad/messages', 400);
  await api(a, path, 400, { text: 'test', from: b.id });
  await api(a, path, 400, { text: ' ' });
  await api(a, path, 400, { text: 'a'.repeat(501) });
  assert.equal((await b.join(chat.id)).status, 403);
  assert.equal((await b.join(second.id)).ok, true);
  assert.equal((await seller.join(chat.id)).ok, true);
  assert.equal((await a.join(chat.id)).ok, true);
  const leaks = [];
  b.socket.on('new_message', msg => leaks.push(msg));
  const delivered = once(seller.socket, 'new_message').then(async ([msg]) => {
    assert.ok(await Message.exists({ _id: msg.id }));
    return msg;
  });
  const echo = once(a.socket, 'new_message');
  const sent = await api(a, path, 201, { text: ' Salut ' });
  assert.equal(sent.from, a.id);
  assert.equal(sent.text, 'Salut');
  assert.deepEqual(await delivered, sent);
  assert.deepEqual((await echo)[0], sent);
  await b.join(second.id);
  assert.deepEqual(leaks, []);
  seller.socket.disconnect();
  const next = await api(a, path, 201, { text: 'Hors ligne' });
  await server.shutdown();
  await mongoose.disconnect();
  await start();
  assert.deepEqual(await api(seller, path, 200), [sent, next]);
});
