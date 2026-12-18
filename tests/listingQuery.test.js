const { test } = require('node:test');
const assert = require('node:assert/strict');
const parse = require('../src/validators/listingQuery');
test('catalog retains the default order without pagination', () => {
  assert.deepEqual(parse({}), { sort: 'createdAt', direction: -1 });
  assert.deepEqual(parse({ page: '2' }), {
    sort: 'createdAt', direction: -1, page: 2, limit: 20,
  });
  assert.equal(parse({ limit: '50' }).page, 1);
});
test('catalog converts valid strings into typed options', () => {
  const result = parse({
    artist: '  Daft Punk ', genre: 'House', maxPrice: '2500',
    sort: 'price', order: 'asc', page: '1000', limit: '50',
  });
  assert.deepEqual(result, {
    artist: 'Daft Punk', genre: 'House', maxPrice: 2500,
    sort: 'price', direction: 1, page: 1000, limit: 50,
  });
});
test('catalog rejects invalid filters and unsafe numeric values', () => {
  const cases = [
    { page: '0' }, { page: '1001' }, { limit: '51' }, { limit: '01' },
    { maxPrice: '1.5' }, { maxPrice: '9007199254740992' },
    { genre: ' ' }, { artist: 'a'.repeat(151) }, { genre: 'a'.repeat(61) },
    { sort: 'sellerId' }, { order: 'ASC' }, { status: 'sold' },
    { artist: ['A', 'B'] }, { genre: { $ne: null } },
  ];
  for (const query of cases) {
    assert.throws(() => parse(query), {
      status: 400, code: 'INVALID_QUERY',
    });
  }
});

