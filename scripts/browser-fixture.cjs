// Test-only preload. Never use in application startup.
const net = require('node:net');
const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (port, ...args) {
  if (!['5189','5192'].includes(String(port)) || String(port)!==process.env.PORT) throw new Error('Unexpected fixture listener');
  return listen.call(this, Number(port), '127.0.0.1', ...args);
};
net.Socket.prototype.connect = function () {
  throw new Error('Outbound sockets disabled in browser fixture');
};
