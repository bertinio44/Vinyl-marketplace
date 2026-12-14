const { Schema, model } = require('mongoose');

const userSchema = new Schema({
  username: { type: String, trim: true, required: true, maxlength: 50 },
  email: {
    type: String, required: true, trim: true, lowercase: true, unique: true,
    maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  passwordHash: { type: String, required: true, select: false },
}, { timestamps: true });

module.exports = model('User', userSchema);
