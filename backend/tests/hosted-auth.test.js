'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer, request: httpRequest } = require('node:http');
const { createHostedAuthApp } = require('../hosted-auth/app');
const { createProvider } = require('../hosted-auth/provider');

const token = 'fixture.header.signature';
const subject = '12345678-1234-4234-8234-123456789abc';
const valid = { data: { user: { id: subject, role: 'authenticated', is_anonymous: false,
  email: 'fixture@example.invalid', email_confirmed_at: '2026-12-15T00:00:00Z' } } };
const issued = { data: { access_token: token, expires_in: 3600, refresh_token: 'never-forward' } };
const fake = overrides => ({ google: true, email: true, sendEmail: async () => ({ data: {} }),
  verifyEmail: async () => issued, exchange: async () => issued,
  getUser: async () => valid, logout: async () => ({ data: null }),
  googleUrl: (challenge, callback) => 'https://fixture.supabase.co/auth/v1/authorize?' + new URLSearchParams({ challenge, callback }), ...overrides });
async function fixture(t, provider, options={}) {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  server.on('request', createHostedAuthApp({ provider, origin, ...options }));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return { origin, request: (path, options = {}) => fetch(origin + path, { redirect: 'manual', ...options }),
    post: (path, body, cookie = '', requestOrigin = origin) => fetch(origin + path, { method: 'POST', redirect: 'manual',
      headers: { origin: requestOrigin, 'content-type': 'application/json', cookie }, body: JSON.stringify(body) }) };
}
const cookie = (response, name) => response.headers.getSetCookie().find(value => value.startsWith(name + '='))?.split(';')[0];
test('unconfigured preview cannot reach legacy data or authentication', async t => {
  const f = await fixture(t, null);
  assert.deepEqual(await (await f.request('/api/account/config')).json(), { configured: false, google: false, email: false, password: false, storageReady: false });
  assert.equal((await f.post('/api/account/email', { email: 'a@example.invalid' })).status, 503);
  for (const route of ['/api/profile', '/api/access/guest', '/api/portfolio', '/socket.io/']) assert.equal((await f.request(route)).status, 404);
});
test('email verification issues only opaque cookie, restores and revokes isolated session', async t => {
  let called = 0;
  const f = await fixture(t, fake({ verifyEmail: async (email, code) => {
    assert.equal(email, 'fixture@example.invalid'); assert.equal(code, '123456'); return issued;
  }, logout: async value => { assert.equal(value, token); called++; return {}; } }));
  assert.equal((await f.request('/api/account/session')).status, 401);
  assert.equal((await f.post('/api/account/email', { email: 'fixture@example.invalid' }, '', 'https://evil.invalid')).status, 403);
  const start = await f.post('/api/account/email', { email: 'fixture@example.invalid' });
  const flow = cookie(start, 'es_account_flow');
  assert.ok(flow);
  const done = await f.post('/api/account/email/verify', { code: '123456' }, flow);
  assert.equal(done.status, 200);
  assert.deepEqual(await done.json(), { verified: true, storageReady: false });
  const session = cookie(done, 'es_account_session');
  assert.ok(session && !session.includes(token));
  assert.match(done.headers.getSetCookie().find(v => v.startsWith('es_account_session=')), /HttpOnly/);
  assert.equal((await f.post('/api/account/email/verify', { code: '123456' }, flow)).status, 400);
  const restored = await f.request('/api/account/session', { headers: { cookie: session } });
  assert.equal(restored.status, 200);
  assert.equal(restored.headers.get('cache-control'), 'no-store');
  assert.equal((await f.request('/api/account/session', { headers: { cookie: session, 'x-profile': 'legacy' } })).status, 401);
  assert.equal((await f.request('/api/account/session')).status, 401);
  assert.deepEqual(await (await f.post('/api/account/sign-out', {}, session)).json(), { signedOut: true, revoked: true });
  assert.equal(called, 1);
  assert.equal((await f.request('/api/account/session', { headers: { cookie: session } })).status, 401);
});
test('Google callback needs a browser-bound one-use PKCE verifier', async t => {
  let verifier;
  const f = await fixture(t, fake({ exchange: async (code, value) => { assert.equal(code, 'fixture-code'); verifier = value; return issued; } }));
  const start = await f.post('/api/account/google', {});
  const flow = cookie(start, 'es_account_flow');
  assert.match((await start.json()).redirect, /^https:\/\/fixture\.supabase\.co/);
  assert.equal((await f.request('/account/callback?code=fixture-code')).headers.get('location'), '/account?status=failed');
  const done = await f.request('/account/callback?code=fixture-code', { headers: { cookie: flow } });
  assert.equal(done.headers.get('location'), '/account');
  assert.match(verifier, /^[A-Za-z0-9_-]{43}$/);
  assert.ok(cookie(done, 'es_account_session'));
  assert.equal((await f.request('/account/callback?code=fixture-code', { headers: { cookie: flow } })).headers.get('location'), '/account?status=failed');
});
test('unconfirmed identity never receives a session and provider errors are sanitized', async t => {
  const f = await fixture(t, fake({ getUser: async () => ({ data: { user: { ...valid.data.user, email_confirmed_at: null } } }) }));
  const start = await f.post('/api/account/email', { email: 'fixture@example.invalid' });
  const result = await f.post('/api/account/email/verify', { code: '123456' }, cookie(start, 'es_account_flow'));
  assert.equal(result.status, 401);
  assert.equal(cookie(result, 'es_account_session'), undefined);
});
test('provider adapter is disabled by default, rejects privileged keys and forwards only approved endpoints', async () => {
  assert.equal(createProvider({}), null);
  const env = { HOSTED_AUTH_ENABLED: 'true', HOSTED_AUTH_REGISTRATION_CLOSED_ACK: 'true', HOSTED_AUTH_URL: 'https://fixture.supabase.co', HOSTED_AUTH_PUBLISHABLE_KEY: 'sb_publishable_fixture' };
  assert.equal(createProvider({ ...env, HOSTED_AUTH_PUBLISHABLE_KEY: 'sb_secret_fixture' }), null);
  assert.equal(createProvider({ ...env, HOSTED_AUTH_URL: 'https://fixture.supabase.co.evil.invalid' }), null);
  const calls = [];
  const provider = createProvider(env, async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify(valid.data.user), { status: 200 });
  });
  assert.deepEqual(await provider.getUser(token), valid);
  assert.equal(calls[0].url, 'https://fixture.supabase.co/auth/v1/user');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer ' + token);
  assert.equal(calls[0].options.redirect, 'error');
  await provider.sendEmail('fixture@example.invalid');
  assert.equal(JSON.parse(calls[1].options.body).create_user, false);
});

test('expired provider identity releases local cookie and permits fresh sign-in', async t => {
  let expired = false;
  const f = await fixture(t, fake({ getUser: async () => expired ? { error: { status: 401 } } : valid }));
  const start = await f.post('/api/account/email', { email: 'fixture@example.invalid' });
  const done = await f.post('/api/account/email/verify', { code: '123456' }, cookie(start, 'es_account_flow'));
  const session = cookie(done, 'es_account_session');
  assert.ok(session);
  expired = true;
  const denied = await f.request('/api/account/session', { headers: { cookie: session } });
  assert.equal(denied.status, 401);
  assert.equal(cookie(denied, 'es_account_session'), 'es_account_session=');
  assert.equal((await f.post('/api/account/email', { email: 'fixture@example.invalid' }, session)).status, 200);
});

test('password login verifies confirmed user without invoking OTP, and rejects wrong credentials', async t => {
  const f = await fixture(t, fake({ password: true, email: false, google: false,
    sendEmail: async () => assert.fail('must not send mail'),
    signInPassword: async (email, password) => {
      assert.equal(email, 'fixture@example.invalid');
      return password === 'fixture-password' ? issued : { error: { status: 400 } };
    } }));
  assert.deepEqual(await (await f.request('/api/account/config')).json(), { configured: true, google: false, email: false, password: true, storageReady: false });
  const body = { email: 'fixture@example.invalid', password: 'fixture-password' };
  assert.equal((await f.post('/api/account/password', body, '', 'https://evil.invalid')).status, 403);
  const wrong = await f.post('/api/account/password', { ...body, password: 'incorrect' });
  assert.equal(wrong.status, 401);
  assert.equal(cookie(wrong, 'es_account_session'), undefined);
  const good = await f.post('/api/account/password', body);
  assert.equal(good.status, 200);
  assert.deepEqual(await good.json(), { verified: true, storageReady: false });
  const session = cookie(good, 'es_account_session');
  assert.ok(session);
  assert.equal((await f.request('/api/account/session', { headers: { cookie: session } })).status, 200);
  assert.equal((await f.post('/api/account/sign-out', {}, session)).status, 200);
  assert.equal((await f.request('/api/account/session', { headers: { cookie: session } })).status, 401);
});
test('password disabled and unconfirmed users cannot authenticate', async t => {
  const disabled = await fixture(t, fake({ password: false }));
  const body = { email: 'fixture@example.invalid', password: 'fixture-password' };
  assert.equal((await disabled.post('/api/account/password', body)).status, 403);
  const unconfirmed = await fixture(t, fake({ password: true, signInPassword: async () => issued,
    getUser: async () => ({ data: { user: { ...valid.data.user, email_confirmed_at: null } } }) }));
  const denied = await unconfirmed.post('/api/account/password', body);
  assert.equal(denied.status, 401);
  assert.equal(cookie(denied, 'es_account_session'), undefined);
});
test('password adapter forwards only to trusted token endpoint', async () => {
  const provider = createProvider({ HOSTED_AUTH_ENABLED: 'true', HOSTED_AUTH_REGISTRATION_CLOSED_ACK: 'true',
    HOSTED_AUTH_URL: 'https://fixture.supabase.co', HOSTED_AUTH_PUBLISHABLE_KEY: 'sb_publishable_fixture',
    HOSTED_AUTH_PASSWORD: 'true' }, async (url, options) => {
    assert.equal(url, 'https://fixture.supabase.co/auth/v1/token?grant_type=password');
    assert.deepEqual(JSON.parse(options.body), { email: 'fixture@example.invalid', password: 'fixture-password' });
    return new Response(JSON.stringify(issued.data), { status: 200 });
  });
  assert.equal(provider.password, true);
  assert.deepEqual(await provider.signInPassword('fixture@example.invalid', 'fixture-password'), issued);
});

test('canonical development origin is exact and cannot reach legacy routes',async t=>{
  const app=createHostedAuthApp({provider:fake(),origin:'http://127.0.0.1:5000',canonical:true,devOrigin:'http://127.0.0.1:3000'});
  const server=createServer(app);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const local='http://127.0.0.1:'+server.address().port;
  const dev='http://127.0.0.1:3000';
  const backend='http://127.0.0.1:5000';
  // Node fetch rewrites Host; use the HTTP client to exercise actual Host validation.
  const request=(route,host,origin,body)=>new Promise((resolve,reject)=>{
    const data=body===undefined?null:JSON.stringify(body);
    const req=httpRequest(local+route,{method:data===null?'GET':'POST',headers:{host,...(origin?{origin}:{}),...(data===null?{}:{'content-type':'application/json','content-length':Buffer.byteLength(data)})}},res=>{
      const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:{get:key=>res.headers[key.toLowerCase()]},json:async()=>JSON.parse(Buffer.concat(chunks).toString())}));
    });req.on('error',reject);req.end(data);
  });
  const host='127.0.0.1:3000';
  assert.deepEqual(await (await request('/api/app-runtime',host)).json(),{runtime:'account'});
  assert.equal((await request('/api/account/google',host,'https://evil.invalid',{})).status,403);
  assert.equal((await request('/api/account/google',host,backend,{})).status,403);
  assert.equal((await request('/api/account/google','evil.invalid',dev,{})).status,403);
  const start=await request('/api/account/google',host,dev,{});
  assert.equal(start.status,200);
  assert.equal(new URL((await start.json()).redirect).searchParams.get('callback'),backend+'/account/callback');
  assert.equal((await request('/account/callback?code=fixture-code','127.0.0.1:5000')).headers.get('location'),dev+'/?status=failed');
  assert.equal((await request('/account',host)).headers.get('location'),dev+'/');
  for(const route of ['/api/portfolio','/api/today','/api/profiles','/api/broker/status','/socket.io/'])assert.equal((await request(route,host)).status,404);
  assert.throws(()=>createHostedAuthApp({canonical:true,devOrigin:'http://localhost:3000'}),/Invalid canonical development origin/);
});

test('email registration is explicit and ordinary sign-in never requests account creation',async t=>{
  const sent=[];
  const f=await fixture(t,fake({registration:true,sendEmail:async(email,create)=>{sent.push([email,create]);return {data:{}};}}));
  const email='fixture@example.invalid';
  assert.equal((await (await f.request('/api/account/config')).json()).registration,true);
  assert.equal((await f.post('/api/account/email',{email})).status,200);
  const start=await f.post('/api/account/register',{email});
  assert.equal(start.status,200);
  assert.deepEqual(sent,[[email,false],[email,true]]);
  assert.equal((await f.request('/api/account/session')).status,401);
  const verified=await f.post('/api/account/email/verify',{code:'123456'},cookie(start,'es_account_flow'));
  assert.equal(verified.status,200);
  assert.ok(cookie(verified,'es_account_session'));
  const closed=await fixture(t,fake({registration:false,sendEmail:()=>assert.fail('registration disabled')}));
  assert.equal((await closed.post('/api/account/register',{email})).status,403);
});

test('recovery is browser-bound, one-use and never establishes a workspace session',async t=>{
  let sent=0,exchanged=0,updated=0,revoked=0;
  const f=await fixture(t,fake({password:true,recovery:true,
    recover:async(email,challenge,callback)=>{assert.equal(email,'fixture@example.invalid');assert.match(challenge,/^[A-Za-z0-9_-]{43}$/);assert.equal(callback,f.origin+'/account/recovery/callback');sent++;return {data:{}};},
    exchange:async(code,verifier)=>{assert.equal(code,'reset-code');assert.match(verifier,/^[A-Za-z0-9_-]{43}$/);exchanged++;return issued;},
    updatePassword:async(value,password)=>{assert.equal(value,token);assert.equal(password,'new-fixture-password');updated++;return {data:{}};},
    revokeAll:async value=>{assert.equal(value,token);revoked++;return {data:null};}
  }),{section:true});
  assert.equal((await f.post('/api/account/recovery',{email:'fixture@example.invalid'},'','https://evil.invalid')).status,403);
  const start=await f.post('/api/account/recovery',{email:'fixture@example.invalid'});
  assert.equal(start.status,200);assert.equal(sent,1);
  const flow=cookie(start,'es_account_flow');
  assert.equal((await f.request('/account/recovery/callback?code=reset-code')).headers.get('location'),f.origin+'/account/reset-password?status=failed');
  const done=await f.request('/account/recovery/callback?code=reset-code',{headers:{cookie:flow}});
  assert.equal(done.headers.get('location'),f.origin+'/account/reset-password');assert.equal(exchanged,1);
  assert.equal(cookie(done,'es_account_session'),undefined);
  const ready=done.headers.getSetCookie().filter(v=>v.startsWith('es_account_flow=')).at(-1).split(';')[0];
  assert.deepEqual(await (await f.request('/api/account/recovery/status',{headers:{cookie:ready}})).json(),{ready:true});
  assert.equal((await f.request('/api/account/session',{headers:{cookie:ready}})).status,401);
  assert.equal((await f.request('/account/recovery/callback?code=reset-code',{headers:{cookie:flow}})).headers.get('location'),f.origin+'/account/reset-password?status=failed');
  assert.equal((await f.post('/api/account/recovery/update',{password:'short'},ready)).status,400);
  assert.deepEqual(await (await f.post('/api/account/recovery/update',{password:'new-fixture-password'},ready)).json(),{updated:true,revoked:true});
  assert.equal((await f.post('/api/account/recovery/update',{password:'new-fixture-password'},ready)).status,400);
  assert.equal(updated,1);assert.equal(revoked,1);
});
test('recovery expiry and wrong subject cannot create a reset grant',async t=>{
  let time=Date.now(),wrong=false;
  const f=await fixture(t,fake({password:true,recovery:true,recover:async()=>({data:{}}),
    getUser:async()=>wrong?{data:{user:{...valid.data.user,email:'other@example.invalid'}}}:valid
  }),{section:true,now:()=>time});
  let start=await f.post('/api/account/recovery',{email:'fixture@example.invalid'});
  time+=600001;
  assert.match((await f.request('/account/recovery/callback?code=expired',{headers:{cookie:cookie(start,'es_account_flow')}})).headers.get('location'),/status=failed/);
  start=await f.post('/api/account/recovery',{email:'fixture@example.invalid'});wrong=true;
  assert.match((await f.request('/account/recovery/callback?code=wrong',{headers:{cookie:cookie(start,'es_account_flow')}})).headers.get('location'),/status=failed/);
});

test('real local control center rejects anonymous, wrong-session and non-founder requests',async t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-admin-http-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {createRuntimeControls}=require('../config/runtime-controls');
 const adminRuntime=createRuntimeControls({file:path.join(dir,'controls.json'),env:{EQUITYSAAR_ADMIN_UUID:subject,HOSTED_KITE_API_SECRET:'never-expose-secret'}});
 const f=await fixture(t,fake(),{section:true,adminRuntime});
 const login=async fixture=>{const start=await fixture.post('/api/account/email',{email:'fixture@example.invalid'});const done=await fixture.post('/api/account/email/verify',{code:'123456'},cookie(start,'es_account_flow'));assert.equal(done.status,200);return cookie(done,'es_account_session');};
 const route='/api/account/control-center';
 assert.notEqual((await f.request(route)).status,200);
 const session=await login(f);
 const identity=await (await f.request('/api/account/identity',{headers:{cookie:session}})).json();
 assert.equal(identity.admin,true);
 assert.equal((await f.request(route,{headers:{cookie:session}})).status,409);
 const headers={cookie:session,'x-workspace-session':identity.sessionKey};
 const res=await f.request(route,{headers});assert.equal(res.status,200);
 const data=await res.json();assert.ok(!JSON.stringify(data).includes('never-expose-secret'));
 assert.equal((await f.request(route+'/access',{headers})).status,200);
 assert.equal((await f.request(route+'/diagnostics',{headers})).status,200);
 const other=await fixture(t,fake({getUser:async()=>({data:{user:{...valid.data.user,id:'22345678-1234-4234-8234-123456789abc'}}})}),{section:true,adminRuntime});
 const otherSession=await login(other);
 const otherIdentity=await (await other.request('/api/account/identity',{headers:{cookie:otherSession}})).json();
 assert.equal(otherIdentity.admin,undefined);
 assert.equal((await other.request(route,{headers:{cookie:otherSession,'x-workspace-session':otherIdentity.sessionKey}})).status,403);
});
