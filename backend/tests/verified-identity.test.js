'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { assertLegacyRuntime } = require('../config/app-auth-mode');
const { createVerifiedIdentity } = require('../middleware/verified-identity');
const SUBJECT = '12345678-1234-4234-8234-123456789abc';
const TOKEN = 'test.header.signature';
const valid = (overrides = {}) => ({ data: { user: { id: SUBJECT, role: 'authenticated', is_anonymous: false,
  email: 'fixture@example.invalid', email_confirmed_at: '2026-12-15T00:00:00Z', ...overrides } }, error: null });

async function invoke(getUser, req = { headers: { authorization: 'Bearer ' + TOKEN } }, timeoutMs = 5000) {
  const response = { headers: {}, statusCode: null, body: null, nextCalls: 0 };
  const res = { set(k,v) { response.headers[k] = v; return this; }, status(v) { response.statusCode = v; return this; },
    json(v) { response.body = v; return this; } };
  await createVerifiedIdentity({ getUser, timeoutMs })(req, res, () => { response.nextCalls++; });
  return { req, ...response };
}
function denied(result, status, code) {
  assert.equal(result.statusCode, status);
  assert.deepEqual(result.body, { success: false, code });
  assert.equal(result.nextCalls, 0);
  assert.equal(result.headers['Cache-Control'], 'no-store');
}

test('legacy runtime is unchanged by default and hosted/unknown modes fail closed', () => {
  assert.equal(assertLegacyRuntime({}), 'legacy');
  assert.equal(assertLegacyRuntime({ APP_AUTH_MODE: 'legacy' }), 'legacy');
  for (const value of ['supabase', '', 'unknown']) assert.throws(() => assertLegacyRuntime({ APP_AUTH_MODE: value }));
});
test('trusted verifier is mandatory', () => {
  assert.throws(() => createVerifiedIdentity());
  assert.throws(() => createVerifiedIdentity({ getUser: async () => valid(), timeoutMs: 0 }));
});
test('verified provider subject wins over untrusted body/query/params and metadata', async () => {
  const req = { headers: { authorization: 'Bearer ' + TOKEN }, body: { userId: 'other' }, query: { profile: 'other' }, params: { name: 'other' } };
  const result = await invoke(async token => { assert.equal(token, TOKEN); return valid({ user_metadata: { admin: true }, app_metadata: { role: 'admin' } }); }, req);
  assert.equal(result.nextCalls, 1);
  assert.deepEqual(req.identity, { subject: SUBJECT });
  assert.ok(Object.isFrozen(req.identity));
  assert.equal(result.headers['Cache-Control'], 'no-store');
});
test('missing, malformed, oversized and duplicate bearer headers never call verifier', async () => {
  const never = async () => { assert.fail('verifier called'); };
  for (const authorization of [undefined, 'Basic abc', 'Bearer abc', 'Bearer a.b.c extra', 'Bearer a.b.' + 'c'.repeat(8192), ['Bearer a.b.c']]) {
    denied(await invoke(never, { headers: { authorization } }), 401, 'authentication_required');
  }
  denied(await invoke(never, { headers: { authorization: 'Bearer ' + TOKEN }, rawHeaders: ['Authorization', 'Bearer a.b.c', 'authorization', 'Bearer x.y.z'] }), 401, 'authentication_required');
});
test('legacy headers or existing identity cannot be combined with bearer credentials', async () => {
  const never = async () => { assert.fail('verifier called'); };
  for (const req of [ { headers: { authorization: 'Bearer ' + TOKEN, 'x-profile': '' } },
    { headers: { authorization: 'Bearer ' + TOKEN, 'x-profile-token': 'legacy' } },
    { headers: { authorization: 'Bearer ' + TOKEN }, profile: 'legacy' },
    { headers: { authorization: 'Bearer ' + TOKEN }, identity: { subject: SUBJECT } } ]) {
    denied(await invoke(never, req), 401, 'identity_conflict');
  }
});
test('provider rejection such as expired or wrong-project token is a generic 401', async () => {
  for (const status of [400,401,403]) denied(await invoke(async () => ({ error: { status, message: TOKEN } })), 401, 'invalid_session');
});
test('provider errors, malformed responses, and timeouts fail closed without details', async () => {
  for (const getUser of [async () => { throw new Error(TOKEN); }, async () => ({ error: { status: 429 } }), async () => ({ error: { status: 500 } }), async () => null, async () => valid({ id: 'bad' }), async () => valid({ id: '00000000-0000-0000-0000-000000000000' }), () => new Promise(() => {})]) {
    denied(await invoke(getUser, undefined, 10), 503, 'identity_unavailable');
  }
});
test('anonymous, unconfirmed and non-authenticated users are rejected', async () => {
  for (const overrides of [{ is_anonymous: true }, { is_anonymous: undefined }, { role: 'service_role' }, { email: null }, { email_confirmed_at: null }, { email_confirmed_at: 'invalid' }]) {
    denied(await invoke(async () => valid(overrides)), 403, 'verified_account_required');
  }
});
test('concurrent requests keep separate verified identities', async () => {
  const other = '87654321-4321-4321-8321-cba987654321';
  const getUser = async token => valid({ id: token === TOKEN ? SUBJECT : other });
  const [a,b] = await Promise.all([invoke(getUser), invoke(getUser, { headers: { authorization: 'Bearer other.header.signature' } })]);
  assert.equal(a.req.identity.subject, SUBJECT);
  assert.equal(b.req.identity.subject, other);
  assert.equal(a.nextCalls, 1);
  assert.equal(b.nextCalls, 1);
});
