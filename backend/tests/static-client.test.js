const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const { mountClientRoutes } = require('../middleware/static-client');

async function fixture(t, built = true) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'equitysaar-static-'));
  const build = path.join(dir, 'build');
  if (built) {
    fs.mkdirSync(path.join(build, 'static'), { recursive: true });
    fs.writeFileSync(path.join(build, 'index.html'), '<html>fixture shell</html>');
    fs.writeFileSync(path.join(build, 'account.html'), '<html>isolated historical account</html>');
    fs.writeFileSync(path.join(build, 'static', 'app.js'), '/* fixture asset */');
  }
  const app = express();
  app.get('/api/known', (_req, res) => res.json({ known: true }));
  app.get('/health', (_req, res) => res.json({ status: 'OK' }));
  mountClientRoutes(app, build);
  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    listener.once('error', reject);
  });
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close(err => err ? reject(err) : resolve());
      server.closeAllConnections();
    });
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return (url, opts) => fetch('http://127.0.0.1:' + server.address().port + url, opts);
}

test('API and health responses never fall through to the SPA', async t => {
  const request = await fixture(t);
  assert.deepEqual(await (await request('/api/known')).json(), { known: true });
  assert.deepEqual(await (await request('/health')).json(), { status: 'OK' });
  for (const [url, method] of [['/api', 'GET'], ['/api/unknown', 'GET'], ['/api/unknown', 'POST'], ['/API/unknown', 'GET']]) {
    const res = await request(url, { method });
    assert.equal(res.status, 404, url);
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await res.json(), { success: false, message: 'API route not found' });
  }
});

test('SPA navigations and assets preserve correct status and content', async t => {
  const request = await fixture(t);
  for (const url of ['/', '/portfolio', '/my-stocks', '/settings?broker=connected', '/account', '/account?status=failed']) {
    const res = await request(url, { headers: { Accept: 'text/html' } });
    assert.equal(res.status, 200, url);
    assert.match(await res.text(), /fixture shell/);
  }
  const historical = await request('/account.html?status=failed', { redirect: 'manual' });
  assert.equal(historical.status, 302);
  assert.equal(historical.headers.get('location'), '/account?status=failed');
  assert.doesNotMatch(await historical.text(), /isolated historical account/);
  const asset = await request('/static/app.js');
  assert.equal(asset.status, 200);
  assert.match(await asset.text(), /fixture asset/);
  for (const url of ['/static/missing.js', '/assets/missing', '/favicon.ico', '/socket.io/']) {
    const res = await request(url);
    assert.equal(res.status, 404, url);
    assert.doesNotMatch(await res.text(), /fixture shell/);
  }
  const jsonRequest = await request('/portfolio', { headers: { Accept: 'application/json' } });
  assert.equal(jsonRequest.status, 404);
});

test('API JSON fallback works without a built client', async t => {
  const request = await fixture(t, false);
  const res = await request('/api');
  assert.equal(res.status, 404);
  assert.equal((await res.json()).success, false);
  assert.equal((await request('/portfolio')).status, 404);
});
