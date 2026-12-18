const { Schema, model } = require('mongoose');

const schema = new Schema({
  chatId: { type: Schema.Types.ObjectId, ref: 'Chat', required: true },
  from: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, trim: true, required: true, validate: text => [...text].length <= 500 },
}, { timestamps: { updatedAt: false } });

schema.index({ chatId: 1, createdAt: 1, _id: 1 });
module.exports = model('Message', schema);
