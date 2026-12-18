require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const createServer = require('./httpServer');
const { connectDatabase } = require('./config/database');

async function start() {
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  const server = createServer();
  await connectDatabase(process.env.MONGODB_URI);
  server.once('error', () => {
    console.error('HTTP startup failed. Check PORT.');
    server.shutdown(() => mongoose.disconnect());
    process.exitCode = 1;
  });
  server.listen(port, process.env.HOST || '127.0.0.1', () => {
    console.log(`Listening on http://127.0.0.1:${port}/api/v1/listings`);
  });
  function stop() {
    server.shutdown(() => mongoose.disconnect());
  }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

start().catch(async error => {
  const configError = ['Invalid PORT', 'Invalid JWT configuration', 'Missing MONGODB_URI'].includes(error.message);
  console.error(configError ? error.message : 'MongoDB startup failed. Check MONGODB_URI, mongod and indexes.');
  await mongoose.disconnect();
  process.exitCode = 1;
});
