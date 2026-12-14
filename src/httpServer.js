const http = require('node:http');
const createApp = require('./app');
const attachNotifications = require('./sockets/notifications');

module.exports = function createServer() {
  const app = createApp();
  const server = http.createServer(app);
  const notifications = attachNotifications(server);
  app.on('listing:sold', notifications.notifySeller);
  server.shutdown = callback => {
    app.off('listing:sold', notifications.notifySeller);
    notifications.close();
    server.close(callback);
  };
  return server;
};
