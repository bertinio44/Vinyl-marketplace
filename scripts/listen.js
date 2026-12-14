require('dotenv').config({ quiet: true });
const WebSocket = require('ws');
const { createInterface } = require('node:readline');

// Read the token from stdin so it never appears in the process arguments.
const input = createInterface({ input: process.stdin });
input.once('line', token => {
  input.close();
  const url = `ws://127.0.0.1:${process.env.PORT || 3000}/api/v1/ws`;
  const client = new WebSocket(url, { headers: { Authorization: 'Bearer ' + token.trim() } });
  client.on('open', () => console.log('Connected. Waiting for sales.'));
  client.on('message', data => console.log(data.toString()));
  client.on('error', () => {
    console.error('Connection failed. Check the server and token.');
    process.exitCode = 1;
  });
  client.on('close', code => console.log('Disconnected:', code));
});
