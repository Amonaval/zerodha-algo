const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const { once, EventEmitter } = require('node:events');
const { configureHttp, handleError, createSockets, bindTicker } = require('../middleware/transport');

async function fixture(t, overrides = {}) {
  const app = express();
  const env = { NODE_ENV: 'production', PUBLIC_APP_ORIGIN: 'https://app.example', ...overrides };
  const log = [];
  configureHttp(app, env);
  app.all('/api/echo/:id', (req, res) => res.json({
    ip: req.ip, body: req.body, query: req.query, method: req.method, id: req.params.id
  }));
  app.get('/api/reject', async () => { throw new Error('private fixture'); });
  app.get('/api/compress', (_req, res) => res.json({ text: 'x'.repeat(5000) }));
  app.use(handleError({ error: msg => log.push(msg) }));
  const server = http.createServer(app);
  const io = createSockets(server, env);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { io.close(resolve); server.closeAllConnections(); }));
  const origin = 'http://127.0.0.1:' + server.address().port;
  return { origin, log, request: (path, opts) => fetch(origin + path, opts) };
}

test('preserves methods, arrays, empty bodies and form parsing', async t => {
  const { request } = await fixture(t);
  for (const method of ['GET', 'DELETE', 'POST', 'PUT', 'PATCH']) {
    const r = await request('/api/echo/FIX?instruments[]=A&instruments[]=B', { method });
    assert.deepEqual(await r.json(), { ip: '127.0.0.1', id: 'FIX', method, body: {}, query: { instruments: ['A','B'] } });
  }
  const r = await request('/api/echo/form', { method: 'POST', body: new URLSearchParams({ 'holding[qty]': '4' }) });
  assert.deepEqual((await r.json()).body, { holding: { qty: '4' } });
  const compressed = await request('/api/compress', { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(compressed.headers.get('content-encoding'), 'gzip');
  assert.equal((await compressed.json()).text.length, 5000);
});

test('malformed and oversized JSON and async failures return redacted errors', async t => {
  const { request, log } = await fixture(t);
  for (const [status, body] of [[400, '{"private fixture":'], [413, JSON.stringify({ data: 'x'.repeat(102401) })], [500]]) {
    const r = body ? await request('/api/echo/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }) : await request('/api/reject');
    assert.equal(r.status, status);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.doesNotMatch(JSON.stringify(await r.json()), /private fixture|stack/);
  }
  assert.equal(log.length, 3);
  assert.doesNotMatch(log.join(' '), /private fixture/);
});

test('trusted proxy is explicit, direct clients cannot spoof rate limit addresses', async t => {
  for (const [trusted, expected] of [['', '127.0.0.1'], ['127.0.0.1/32', '192.0.2.1']]) {
    const { request } = await fixture(t, { TRUSTED_PROXY_CIDRS: trusted });
    const r = await request('/api/echo/ip', { headers: { 'X-Forwarded-For': '192.0.2.9, 192.0.2.1' } });
    assert.equal((await r.json()).ip, expected);
  }
});

test('HTTP, preflight and socket handshakes enforce browser origin', async t => {
  const { request, origin } = await fixture(t);
  for (const value of [origin, 'https://app.example', 'https://app.example.invalid', 'null']) {
    const trusted = [origin, 'https://app.example'].includes(value);
    const headers = { Origin: value, 'X-Forwarded-Host': 'app.example.invalid' };
    const r = await request('/api/echo/cors', { method: 'OPTIONS', headers });
    assert.equal(r.status, trusted ? 204 : 403);
    assert.equal(r.headers.get('access-control-allow-origin'), trusted ? value : null);
    const socket = await request('/socket.io/?transport=polling&EIO=4', { headers });
    assert.equal(socket.status, trusted ? 200 : 403);
    if (trusted) assert.match(await socket.text(), /"maxPayload":100000/);
  }
});

test('ticker rejects invalid, oversized or cumulative excess, deduplicates and releases', () => {
  const socket = Object.assign(new EventEmitter(), { id: 'fixture' });
  const calls = [];
  bindTicker(socket, {
    addSubscription: (id, tokens) => calls.push([id, '+', tokens.length]),
    removeSubscription: (id, tokens) => calls.push([id, '-', tokens.length]),
    removeClient: id => calls.push([id])
  });
  for (const bad of [null, {}, -1, 1.2, [3, 'bad'], Array(3001).fill(1)]) socket.emit('subscribe', bad);
  socket.emit('subscribe', [1, '1']);
  socket.emit('subscribe', Array.from({ length: 3000 }, (_, i) => i + 2));
  socket.emit('unsubscribe', [1, 2]);
  socket.emit('disconnect');
  assert.deepEqual(calls, [['fixture', '+', 1], ['fixture', '-', 1], ['fixture']]);
});

test('legacy profile policy follows route casing, slash and query parser semantics', async t => {
  const original = process.env.PROFILE_AUTH;
  process.env.PROFILE_AUTH = 'true';
  t.after(() => {
    if (original === undefined) delete process.env.PROFILE_AUTH;
    else process.env.PROFILE_AUTH = original;
  });
  const app = express();
  configureHttp(app, { NODE_ENV: 'production' });
  app.use('/api', require('../middleware/profile-auth').middleware);
  app.use((_req, res) => res.sendStatus(204));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  for (const [url, status, method = 'GET'] of [
    ['/market', 204], ['/access/guest', 204, 'POST'], ['/TODAY/', 401],
    ['/Portfolio/holdings', 401], ['/profiles/', 403], ['/Profiles/Example/', 403, 'DELETE'],
    ['/profiles/Example/EXPORT', 403], ['/paper?profile[]=fixture', 403],
    ['/today?profile=a&profile=b', 403], ['/profiles/a/watchlist?profile=b', 403],
  ]) assert.equal((await fetch(base + url, { method })).status, status, url);
});
