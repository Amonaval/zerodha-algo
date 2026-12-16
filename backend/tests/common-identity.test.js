'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createServer } = require('node:http');
const { mountAccountSection } = require('../hosted-auth/local-section');
const { createHostedAuthApp } = require('../hosted-auth/app');
const { createWorkspaceFixture } = require('./fixtures/workspace-fixture');
const { hasAccountCookie } = require('../hosted-auth/account-cookie');
test('account cookie blocks legacy APIs; verified view changes, expiry is not local fallback', async t => {
  let now = Date.now();
  const { provider, repository, rejected, users } = createWorkspaceFixture();
  const app = express();
  const server = createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  mountAccountSection(app, createHostedAuthApp({ origin, provider, workspaceRepository: repository, section: true, now: () => now }));
  app.get('/api/today', (req, res) => res.json({ legacy: true }));
  const call = (path, cookie = '', body, headers = {}) => fetch(origin + path, {
    headers: { cookie, ...headers, ...(body === undefined ? {} : { origin, 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) })
  });
  const login = async email => {
    const response = await call('/api/account/password', '', { email, password: 'fixture-password' });
    assert.equal(response.status, 200);
    return response.headers.getSetCookie().find(value => value.startsWith('es_account_session=')).split(';')[0];
  };
  assert.deepEqual(await (await call('/api/account/identity')).json(), { kind: 'local' });
  assert.deepEqual(await (await call('/api/today')).json(), { legacy: true });
  const a = await login(users[0].email);
  const b = await login(users[1].email);
  const av = await (await call('/api/account/identity', a)).json();
  const bv = await (await call('/api/account/identity', b)).json();
  assert.equal(av.kind, 'verified'); assert.equal(bv.kind, 'verified'); assert.notEqual(av.sessionKey, bv.sessionKey);
  assert.equal((await call('/api/today', a, undefined, { 'x-profile': 'amol', 'x-profile-token': 'legacy' })).status, 409);
  assert.equal((await call('/api/today', 'es_account_session=invalid')).status, 409);
  assert.equal((await call('/api/account/identity', a, undefined, { 'x-profile': 'amol' })).status, 401);
  assert.equal((await call('/api/account/workspace', b, undefined, { 'x-workspace-session': av.sessionKey })).status, 409);
  rejected.add(users[0].token);
  assert.equal((await call('/api/account/identity', a)).status, 401);
  now += 3600001;
  assert.equal((await call('/api/account/identity', b)).status, 401);
  assert.equal((await call('/api/today', b)).status, 409);
});
test('cookie deny detection never treats absence as a verified session', () => {
  assert.equal(hasAccountCookie({ headers: {} }), false);
  assert.equal(hasAccountCookie({ headers: { cookie: 'foo=1; es_account_session=; other=2' } }), true);
  assert.equal(hasAccountCookie({ headers: { cookie: 'es_account_session_other=1' } }), false);
});
