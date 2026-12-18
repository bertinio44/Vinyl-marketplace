const HttpError = require('../HttpError');
const service = require('../services/listing.service');
const validateListing = require('../validation');
const parseListingQuery = require('../validators/listingQuery');

function publicListing({ id, sellerId, vinyl, price, condition, description, status }) {
  return { id, sellerId, vinyl, price, condition, description, status };
}

async function list(req, res) {
  const options = parseListingQuery(req.query);
  const items = await service.list(options);
  res.json(items.map(publicListing));
}

async function get(req, res) {
  res.json(publicListing(await service.get(req.params.id)));
}

async function create(req, res) {
  const data = validateListing(req.body);
  const item = await service.create(data, req.user.id);
  res.status(201).json(publicListing(item));
}

async function update(req, res) {
  const changes = validateListing(req.body, true);
  const item = await service.update(req.params.id, req.user.id, changes);
  res.json(publicListing(item));
}

async function withdraw(req, res) {
  await service.withdraw(req.params.id, req.user.id);
  res.status(204).end();
}

function receipt({ id, purchase: { amount, purchasedAt } }) {
  return { listingId: id, amount, purchasedAt };
}

async function purchase(req, res) {
  if (req.body !== undefined && (!req.body || typeof req.body !== 'object'
      || Array.isArray(req.body) || Object.keys(req.body).length)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Purchase requires an empty body');
  }
  const sold = await service.purchase(req.params.id, req.user.id);
  const result = receipt(sold);
  // A notification failure cannot undo the committed sale.
  try {
    req.app.emit('listing:sold', sold.sellerId.toString(), result);
  } catch {
    console.warn('Sale persisted but seller notification failed');
  }
  res.status(201).json(result);
}

async function mine(req, res) {
  const items = await service.mine(req.user.id);
  res.json(items.map(item => {
    const result = publicListing(item);
    if (item.purchase) {
      const { amount, purchasedAt } = item.purchase;
      result.purchase = { amount, purchasedAt };
    }
    return result;
  }));
}

async function purchases(req, res) {
  res.json((await service.purchases(req.user.id)).map(receipt));
}

module.exports = { list, get, create, update, withdraw, purchase, mine, purchases };
