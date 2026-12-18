const { Server } = require('socket.io');
const { authenticate } = require('../services/auth.service');
const registerChat = require('./chat');

module.exports = function attachNotifications(server) {
  const io = new Server(server);
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== 'string') throw new Error();
      socket.data = await authenticate('Bearer ' + token);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });
  io.on('connection', socket => {
    const { user, expiresAt } = socket.data;
    socket.join('user:' + user.id);
    registerChat(socket, user.id);

    // Recheck long-lived tokens without exceeding the timer limit.
    let timer;
    function expire() {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) return socket.disconnect(true);
      timer = setTimeout(expire, Math.min(remaining, 2147483647));
    }
    socket.once('disconnect', () => clearTimeout(timer));
    expire();
  });
  return io;
};
