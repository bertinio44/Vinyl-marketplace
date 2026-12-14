const { WebSocket, WebSocketServer } = require('ws');
const { authenticate } = require('../services/auth.service');

function reject(socket, status) {
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

function attachNotifications(server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const sessions = new Map();

  server.on('upgrade', async (req, socket, head) => {
    const onError = () => socket.destroy();
    socket.on('error', onError);
    if (req.url !== '/api/v1/ws') return reject(socket, '404 Not Found');

    let session;
    try {
      session = await authenticate(req.headers.authorization);
    } catch (error) {
      return reject(socket, error.status === 401 ? '401 Unauthorized' : '503 Service Unavailable');
    }
    if (socket.destroyed || !server.listening) return socket.destroy();
    socket.off('error', onError);
    wss.handleUpgrade(req, socket, head, client => {
      const { user, expiresAt } = session;
      sessions.set(client, { id: user.id, expiresAt });
      client.on('error', () => client.terminate());
      client.on('close', () => sessions.delete(client));
    });
  });

  // Long JWT lifetimes can exceed the maximum duration of a single JS timer.
  const expiryCheck = setInterval(() => {
    for (const [client, session] of sessions) {
      if (session.expiresAt <= Date.now()) client.close(1008, 'Token expired');
    }
  }, 1000);
  expiryCheck.unref();

  function close() {
    clearInterval(expiryCheck);
    for (const client of sessions.keys()) client.close(1001, 'Server shutting down');
    // Bound shutdown time if a peer never acknowledges the close frame.
    const deadline = setTimeout(() => {
      for (const client of sessions.keys()) client.terminate();
    }, 2000);
    deadline.unref();
    wss.close(() => clearTimeout(deadline));
  }

  function notifySeller(sellerId, receipt) {
    const message = JSON.stringify({ event: 'listing:sold', data: { ...receipt, status: 'sold' } });
    for (const [client, session] of sessions) {
      if (session.id !== sellerId || session.expiresAt <= Date.now()) continue;
      if (client.readyState !== WebSocket.OPEN) continue;
      client.send(message, error => {
        if (error) client.terminate();
      });
    }
  }

  return { notifySeller, close };
}

module.exports = attachNotifications;
