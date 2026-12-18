const { requireMember } = require('../services/chat.service');

module.exports = function registerChat(socket, userId) {
  socket.on('join_room', async (chatId, reply) => {
    const respond = typeof reply === 'function' ? reply : () => {};
    try {
      const chat = await requireMember(chatId, userId);
      if (!socket.connected) return;
      await socket.join(chat.id);
      respond({ ok: true });
    } catch (error) {
      respond({ ok: false, status: error.status ?? 500 });
    }
  });
  socket.on('leave_room', id => {
    if (typeof id === 'string' && /^[a-f0-9]{24}$/.test(id)) socket.leave(id);
  });
};
