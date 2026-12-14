const { Schema, model } = require('mongoose');

const userRef = { type: Schema.Types.ObjectId, ref: 'User', required: true };
const cents = { type: Number, min: 1, required: true, validate: Number.isSafeInteger };
const vinylSchema = new Schema({
  title: { type: String, trim: true, required: true, maxlength: 150 },
  artist: { type: String, trim: true, required: true, maxlength: 150 },
  genre: { type: String, trim: true, maxlength: 60 },
  format: { type: String, trim: true, maxlength: 30 },
  releaseYear: { type: Number, min: 1900, validate: year => Number.isInteger(year) && year <= new Date().getFullYear() },
}, { _id: false });

const purchaseSchema = new Schema({
  buyerId: userRef,
  amount: cents,
  purchasedAt: { type: Date, required: true, default: Date.now },
}, { _id: false });

const listingSchema = new Schema({
  sellerId: { ...userRef, immutable: true },
  vinyl: { type: vinylSchema, required: true },
  price: cents,
  description: { type: String, trim: true, maxlength: 2000 },
  condition: { type: String, required: true, enum: ['M', 'NM', 'VG+', 'VG', 'G+', 'G', 'F', 'P'] },
  status: { type: String, enum: ['available', 'sold', 'deleted'], default: 'available', required: true },
  purchase: { type: purchaseSchema, default: null },
}, { timestamps: true });

listingSchema.pre('validate', function () {
  if ((this.status === 'sold') !== Boolean(this.purchase)
      || (this.purchase && (this.purchase.amount !== this.price || this.sellerId?.equals(this.purchase.buyerId)))) {
    this.invalidate('purchase', 'Inconsistent purchase');
  }
});

listingSchema.index({ sellerId: 1 });
listingSchema.index({ "purchase.buyerId": 1 });
listingSchema.index({ status: 1, createdAt: -1, _id: -1 });
module.exports = model('Listing', listingSchema);
