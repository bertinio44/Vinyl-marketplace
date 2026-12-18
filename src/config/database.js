const mongoose = require('mongoose');
const Listing = require('../models/Listing');
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const User = require('../models/User');


async function connectDatabase(uri) {
  if (!uri) throw new Error('Missing MONGODB_URI');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
  await Promise.all([User.init(), Listing.init(), Chat.init(), Message.init()]);
}

module.exports = { connectDatabase };
