const HttpError = require('../HttpError');
const allowed = [
  'artist', 'genre', 'maxPrice', 'sort', 'order', 'page', 'limit',
];
function invalid() {
  throw new HttpError(400, 'INVALID_QUERY', 'Invalid listing query');
}
function integer(raw, max) {
  if (!/^[1-9][0-9]*$/.test(raw)) invalid();
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value > max) invalid();
  return value;
}
function parseListingQuery(query) {
  for (const [key, value] of Object.entries(query)) {
    if (!allowed.includes(key) || typeof value !== 'string') invalid();
  }
  const { sort = 'createdAt', order = 'desc' } = query;
  if (!['createdAt', 'price'].includes(sort)) invalid();
  if (!['asc', 'desc'].includes(order)) invalid();
  const options = { sort, direction: order === 'asc' ? 1 : -1 };
  for (const key of ['artist', 'genre']) {
    if (query[key] === undefined) continue;
    const value = query[key].trim();
    const max = key === 'artist' ? 150 : 60;
    if (!value || value.length > max) invalid();
    options[key] = value;
  }
  if (query.maxPrice !== undefined) {
    options.maxPrice = integer(query.maxPrice, Number.MAX_SAFE_INTEGER);
  }
  if (query.page !== undefined || query.limit !== undefined) {
    options.page = integer(query.page ?? '1', 1000);
    options.limit = integer(query.limit ?? '20', 50);
  }
  return options;
}
module.exports = parseListingQuery;
