const { pipeline } = require('node:stream/promises');
const HttpError = require('../HttpError');
const listings = require('../services/listing.service');

function cell(value) {
  let text = String(value ?? '');
  // Keep spreadsheet applications from evaluating user-supplied formulas.
  if (/^\s*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

async function* csvRows(cursor, first) {
  yield 'listingId,title,artist,condition,status,priceCents,amountCents,purchasedAt\r\n';
  let item = first;
  while (item) {
    const { _id, vinyl, condition, status, price, purchase } = item;
    const values = [_id, vinyl.title, vinyl.artist, condition, status, price,
      purchase?.amount, purchase?.purchasedAt.toISOString()];
    yield values.map(cell).join(',') + '\r\n';
    item = await cursor.next();
  }
}

module.exports = async function exportListings(req, res) {
  const query = req.query;
  if (Object.keys(query).some(key => key !== 'status')
      || (query.status !== undefined && !['available', 'sold'].includes(query.status))) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Expected status=available or status=sold');
  }

  const cursor = listings.exportCursor(req.user.id, query.status);
  try {
    // Surface initial database failures as JSON before committing CSV headers.
    const first = await cursor.next();
    if (res.destroyed) return;
    res.attachment('listings.csv');
    res.set('Cache-Control', 'private, no-store');
    await pipeline(csvRows(cursor, first), res);
  } catch (error) {
    if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw error;
  } finally {
    await cursor.close();
  }
};
