const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Writable } = require('node:stream');
const exportListings = require('../src/controllers/export.controller');
const listings = require('../src/services/listing.service');

const req = { query: {}, user: { id: 'seller' } };

test('CSV closes the cursor and propagates initial read errors before sending headers', async t => {
  const close = t.mock.fn();
  const failure = new Error('Database unavailable');
  t.mock.method(listings, 'exportCursor', () => ({ close, next: async () => { throw failure; } }));
  await assert.rejects(exportListings(req, {}), failure);
  assert.equal(close.mock.callCount(), 1);
});

test('CSV closes the cursor on client disconnect', async t => {
  const close = t.mock.fn();
  const next = t.mock.fn(async () => ({ vinyl: { title: 'Album', artist: 'Artist' } }));
  t.mock.method(listings, 'exportCursor', () => ({ close, next }));
  const res = new Writable({
    write(chunk, encoding, callback) {
      this.destroy();
      callback();
    },
  });
  res.attachment = res.set = () => {};
  await exportListings(req, res);
  assert.equal(close.mock.callCount(), 1);
  assert.ok(next.mock.callCount() <= 2);
});
