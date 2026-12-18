const path = require('node:path');
const mongoose = require('mongoose');
const authRoutes = require("./auth.routes");
const { validateConfig } = require("./services/auth.service");
const HttpError = require('./HttpError');
const express = require('express');
const listingRoutes = require('./listing.routes');

function createApp() {
  validateConfig();
  const app = express();
  app.get('/health', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ready });
  });
  app.set('views', path.join(__dirname, '../views'));
  app.set('view engine', 'pug');
  app.use('/assets', express.static(path.join(__dirname, '../public')));
  app.get(['/chat', '/chat/:chatId'], (req, res) => res.render('chat', { chatId: req.params.chatId || '' }));
  app.use(express.json({ limit: '32kb' }));
  app.use('/api/v1', authRoutes);
  app.use('/api/v1/chats', require('./chat.routes'));
  app.use('/api/v1/listings', listingRoutes);
  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } }));
  app.use((err, req, res, next) => {
    if (res.headersSent || res.destroyed) return next(err);
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: { code: err.code, message: err.message } });
    }
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    const code = status === 500 ? 'INTERNAL_ERROR' : 'VALIDATION_ERROR';
    const message = status === 500 ? 'Internal server error' : 'Invalid request';
    res.status(status).json({ error: { code, message } });
  });
  return app;
}

module.exports = createApp;
