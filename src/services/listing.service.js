const Listing = require('../models/Listing');
const HttpError = require('../HttpError');

function list(options) {
  const { artist, genre, maxPrice, sort, direction, page, limit } = options;
  const filter = { status: 'available' };
  if (artist !== undefined) filter['vinyl.artist'] = artist;
  if (genre !== undefined) filter['vinyl.genre'] = genre;
  if (maxPrice !== undefined) filter.price = { $lte: maxPrice };
  const query = Listing.find(filter).sort({
    [sort]: direction,
    _id: direction,
  });
  if (limit !== undefined) {
    query.skip((page - 1) * limit).limit(limit);
  }
  return query.exec();
}

async function get(id) {
  const item = await Listing.findOne({ _id: id, status: { $ne: 'deleted' } });
  if (!item) throw new HttpError(404, 'NOT_FOUND', 'Listing not found');
  return item;
}

function create(data, sellerId) {
  return Listing.create({ ...data, sellerId });
}

async function writeAvailable(id, sellerId, changes) {
  const item = await Listing.findOneAndUpdate(
    { _id: id, sellerId, status: 'available' },
    { $set: changes },
    { returnDocument: 'after', runValidators: true },
  );
  if (item) return item;
  const current = await get(id);
  if (!current.sellerId.equals(sellerId)) throw new HttpError(403, 'FORBIDDEN', 'Only the seller can edit');
  throw new HttpError(409, 'UNAVAILABLE', 'Listing unavailable');
}

function update(id, sellerId, data) {
  // Dotted paths keep the other vinyl fields intact, even during concurrent edits.
  const { vinyl, ...changes } = data;
  for (const [field, value] of Object.entries(vinyl ?? {})) {
    changes['vinyl.' + field] = value;
  }
  return writeAvailable(id, sellerId, changes);
}

function withdraw(id, sellerId) {
  return writeAvailable(id, sellerId, { status: 'deleted' });
}

async function purchase(id, buyerId) {
  const item = await get(id);
  if (item.sellerId.equals(buyerId)) throw new HttpError(403, 'FORBIDDEN', 'Cannot buy your own listing');

  // Price and availability must still match when MongoDB commits the sale.
  const sold = await Listing.findOneAndUpdate(
    { _id: id, sellerId: { $ne: buyerId }, status: 'available', price: item.price },
    { $set: { status: 'sold', purchase: { buyerId, amount: item.price, purchasedAt: new Date() } } },
    { returnDocument: 'after', runValidators: true },
  );
  if (sold) return sold;
  await get(id); // A concurrent withdrawal must return 404.
  throw new HttpError(409, 'UNAVAILABLE', 'Listing unavailable or price changed');
}

function mine(sellerId) {
  return Listing.find({ sellerId, status: { $ne: 'deleted' } }).sort({ createdAt: -1, _id: -1 });
}

function exportCursor(sellerId, status) {
  return Listing.find({ sellerId, status: status ?? { $in: ['available', 'sold'] } })
    .select('vinyl.title vinyl.artist condition status price purchase.amount purchase.purchasedAt')
    .lean()
    .cursor({ batchSize: 100 });
}

function purchases(buyerId) {
  return Listing.find({ 'purchase.buyerId': buyerId, status: 'sold' }).sort({ 'purchase.purchasedAt': -1 });
}

module.exports = { list, get, create, update, withdraw, purchase, mine, purchases, exportCursor };
