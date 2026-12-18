const { Router } = require('express');
const service = require('./services/chat.service');
const requireAuth = require('./middlewares/requireAuth');
const HttpError = require('./HttpError');

const router = Router();
router.use(requireAuth);

function field(body, name) {
  if (!body || Object.keys(body).length !== 1 || !Object.hasOwn(body, name)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Expected only ' + name);
  }
  return body[name];
}

function message({ id, chatId, from, text, createdAt }) {
  return { id, chatId, from, text, createdAt };
}

router.post('/', async (req, res) => {
  const { chat, created } = await service.open(field(req.body, 'listingId'), req.user.id);
  const { id, listingId, buyerId, sellerId } = chat;
  res.status(created ? 201 : 200).json({ id, listingId, buyerId, sellerId });
});

router.get('/', async (req, res) => {
  const chats = await service.list(req.user.id);
  res.json(chats.map(({ id, listingId, buyerId, sellerId }) => ({
    id, listingId: listingId.id, vinyl: listingId.vinyl,
    buyerId: buyerId.id, sellerId: sellerId.id,
    peer: buyerId.id === req.user.id ? sellerId.username : buyerId.username,
  })));
});

router.get('/:chatId/messages', async (req, res) => {
  const items = await service.history(req.params.chatId, req.user.id);
  res.json(items.map(message));
});

router.post('/:chatId/messages', async (req, res) => {
  const saved = await service.send(req.params.chatId, req.user.id, field(req.body, 'text'));
  const result = message(saved);
  const io = req.app.get('io');
  io.to(String(saved.chatId)).emit('new_message', result);
  res.status(201).json(result);
});

module.exports = router;
