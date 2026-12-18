const Chat = require('../models/Chat');
const Message = require('../models/Message');
const Listing = require('../models/Listing');
const HttpError = require('../HttpError');

function checkId(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id)) {
    throw new HttpError(400, 'INVALID_ID', 'Invalid identifier');
  }
}

async function open(listingId, buyerId) {
  checkId(listingId);
  const key = { listingId, buyerId };
  const existing = await Chat.findOne(key);
  if (existing) return { chat: existing, created: false };

  const listing = await Listing.findById(listingId);
  if (!listing || listing.status === 'deleted') throw new HttpError(404, 'NOT_FOUND', 'Listing not found');
  if (listing.sellerId.equals(buyerId)) throw new HttpError(403, 'FORBIDDEN', 'Cannot contact yourself');
  if (listing.status !== 'available') throw new HttpError(409, 'UNAVAILABLE', 'Listing unavailable');
  try {
    const chat = await Chat.create({ ...key, sellerId: listing.sellerId });
    return { chat, created: true };
  } catch (error) {
    // A concurrent request may have created the same conversation.
    if (error.code !== 11000) throw error;
    const chat = await Chat.findOne(key);
    if (!chat) throw error;
    return { chat, created: false };
  }
}

async function requireMember(chatId, userId) {
  checkId(chatId);
  const chat = await Chat.findById(chatId);
  if (!chat) throw new HttpError(404, 'NOT_FOUND', 'Chat not found');
  if (!chat.buyerId.equals(userId) && !chat.sellerId.equals(userId)) {
    throw new HttpError(403, 'FORBIDDEN', 'Chat membership required');
  }
  return chat;
}

function list(userId) {
  return Chat.find({ $or: [{ buyerId: userId }, { sellerId: userId }] })
    .populate('listingId', 'vinyl.title vinyl.artist')
    .populate('buyerId sellerId', 'username')
    .sort({ createdAt: -1, _id: -1 });
}

async function history(chatId, userId) {
  await requireMember(chatId, userId);
  return Message.find({ chatId }).sort({ createdAt: 1, _id: 1 });
}

async function send(chatId, userId, text) {
  if (typeof text !== 'string' || !text.trim() || [...text.trim()].length > 500) {
    throw new HttpError(400, 'INVALID_TEXT', 'Expected 1 to 500 characters');
  }
  await requireMember(chatId, userId);
  return Message.create({ chatId, from: userId, text });
}

module.exports = { open, list, requireMember, history, send };
