const http = require('node:http');
const createApp = require('./app');
const attachNotifications = require('./sockets/notifications');

module.exports = function createServer() {
  const app = createApp();
  const server = http.createServer(app);
  const io = attachNotifications(server);
  app.set('io', io);
  app.on('listing:sold', (sellerId, receipt) => {
    io.to('user:' + sellerId).emit('listing:sold', { ...receipt, status: 'sold' });
  });
  // Socket.IO closes the underlying HTTP server too.
  server.shutdown = callback => io.close(callback);
  return server;
};
