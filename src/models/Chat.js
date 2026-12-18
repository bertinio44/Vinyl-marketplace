const { Schema, model } = require('mongoose');

const reference = ref => ({ type: Schema.Types.ObjectId, ref, required: true, immutable: true });
const schema = new Schema({
  listingId: reference('Listing'),
  buyerId: reference('User'),
  sellerId: reference('User'),
}, { timestamps: true });

schema.index({ listingId: 1, buyerId: 1 }, { unique: true });
schema.index({ buyerId: 1 });
schema.index({ sellerId: 1 });

module.exports = model('Chat', schema);
