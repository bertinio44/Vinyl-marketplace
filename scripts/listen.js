require('dotenv').config({ quiet: true });
const { io } = require('socket.io-client');
const { createInterface } = require('node:readline');

const input = createInterface({ input: process.stdin });
input.once('line', token => {
  input.close();
  const socket = io(`http://127.0.0.1:${process.env.PORT || 3000}`, {
    auth: { token: token.trim() }, reconnection: false,
  });
  socket.on('connect', () => console.log('Connected. Waiting for sales.'));
  socket.on('listing:sold', data => console.log(JSON.stringify({ event: 'listing:sold', data })));
  socket.on('connect_error', () => {
    console.error('Connection failed. Check the server and token.');
    process.exitCode = 1;
  });
  socket.on('disconnect', reason => console.log('Disconnected:', reason));
});
