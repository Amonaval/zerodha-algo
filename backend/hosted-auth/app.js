'use strict';
const express = require('express');
const helmet = require('helmet');
const { randomBytes, createHash } = require('node:crypto');
const path = require('node:path');
const { createVerifiedIdentity } = require('../middleware/verified-identity');
const { mountWorkspaceRoutes } = require('../workspace/routes');
const {mountGuestBrokerDemo}=require('../broker-preview/guest-demo');

const random = () => randomBytes(32).toString('base64url');
const FLOW = 'es_account_flow';
const { SESSION, hasAccountCookie } = require('./account-cookie');
const MAX_ENTRIES = 256;
const COOKIE = { httpOnly: true, sameSite: 'lax', path: '/' };
// Loopback preview only. Hosted TLS, durable sessions and distributed limits
// require a separate review; no legacy routes, sockets or data are imported.
function createHostedAuthApp({ provider = null, origin = 'http://127.0.0.1:5000',
  buildDir = path.resolve(__dirname, '../../client/build'), now = Date.now, workspaceRepository = null, brokerPreview = null, adminPreview = null, adminRuntime = null, marketPreview = null, canonical = false, devOrigin = null, section = false, shareMarket = false, guestBrokerDemo = false } = {}) {
  const parsed = new URL(origin);
  if (parsed.origin !== origin || parsed.protocol !== 'http:' || parsed.hostname !== '127.0.0.1') {
    throw new Error('Account preview must use an exact loopback HTTP origin.');
  }
  // Only the explicitly approved Vite development origin is accepted, with
  // Host preserved by the proxy. Never trust forwarded or arbitrary origins.
  if(devOrigin!==null&&(!(canonical||section)||devOrigin!=='http://127.0.0.1:3000'||parsed.port!=='5000'))throw new Error('Invalid canonical development origin');
  const allowedOrigins=new Map([[parsed.host,origin]]);
  if(devOrigin)allowedOrigins.set(new URL(devOrigin).host,devOrigin);
  if(section&&devOrigin){allowedOrigins.set('localhost:3000','http://localhost:3000');allowedOrigins.set('localhost:5000','http://localhost:5000');}
  const callbackHome=canonical?(devOrigin||origin):'';
  const accountHome=canonical?callbackHome+'/':'/account';
  const brokerHome=canonical?callbackHome+'/settings':'/account';
  // Cookies are host-specific; return to the same loopback hostname.
  const sectionHome=req=>section&&devOrigin?(req.headers.host.startsWith('localhost:')?'http://localhost:3000/account':'http://127.0.0.1:3000/account'):null;
  const homeFor=req=>sectionHome(req)||accountHome;
  const signedInHomeFor=req=>sectionHome(req)?.replace(/\/account$/, '/')||accountHome;
  const brokerHomeFor=req=>sectionHome(req)?.replace(/\/account$/, '/settings')||brokerHome;
  const recoveryEnabled=!!(section&&provider?.password&&provider?.recovery);
  const recoveryOrigin=req=>sectionHome(req)?.replace(/\/account$/, '')||origin;
  const recoveryPage=req=>recoveryOrigin(req)+'/account/reset-password';
  const app = express();
  if(section && shareMarket)app.locals.sharedMarket=marketPreview;
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    strictTransportSecurity: false }));
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    const requestOrigin=allowedOrigins.get(req.headers.host);
    if (!requestOrigin) return res.status(403).json({ code: 'wrong_origin' });
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers.origin !== requestOrigin) {
      return res.status(403).json({ code: 'wrong_origin' });
    }
    return next();
  });
  if (workspaceRepository) {
    app.use('/api/account/workspace/guest-import', express.json({ limit: '160kb' }));
    app.use('/api/account/workspace', express.json({ limit: '64kb' }));
  }
  app.use(express.json({ limit: '4kb' }));
  // Synthetic guest broker is injected only by the offline fixture, never by env.
  const guestBroker=mountGuestBrokerDemo(app,{enabled:guestBrokerDemo===true&&section,now,home:brokerHomeFor});
  const flows = new Map();
  const sessions = new Map();
  let windowStart = 0;
  let attempts = 0;
  function readCookie(req, name) {
    const matches = (req.headers.cookie || '').split(';').map(s => s.trim())
      .filter(s => s.startsWith(name + '=')).map(s => s.slice(name.length + 1));
    return matches.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(matches[0]) ? matches[0] : '';
  }
  function get(map, id) {
    const item = map.get(id);
    if (!item || item.expires <= now()) { map.delete(id); return null; }
    return item;
  }
  function put(map, value) {
    for (const [id, item] of map) if (item.expires <= now()) map.delete(id);
    if (map.size >= MAX_ENTRIES) return null;
    const id = random();
    map.set(id, value);
    return id;
  }
  const deny = (res, status, code) => res.status(status).json({ code });
  const verify = provider ? createVerifiedIdentity({ getUser: token => provider.getUser(token) }) : null;
  function available(req, res, next) {
    if (!provider) return deny(res, 503, 'auth_unconfigured');
    if (req.headers.authorization !== undefined || req.headers['x-profile'] !== undefined ||
        req.headers['x-profile-token'] !== undefined) return deny(res, 401, 'identity_conflict');
    return next();
  }
  function limit(req, res, next) {
    if (now() - windowStart >= 60000) { windowStart = now(); attempts = 0; }
    if (++attempts > 20) return deny(res, 429, 'try_later');
    return next();
  }
  function startFlow(req, res, value) {
    flows.delete(readCookie(req, FLOW));
    const id = put(flows, { ...value, expires: now() + 10 * 60_000, attempts: 0 });
    if (id) res.cookie(FLOW, id, { ...COOKIE, maxAge: 10 * 60_000 });
    return id;
  }
  function consumeFlow(req, res) {
    const id = readCookie(req, FLOW);
    const flow = get(flows, id);
    flows.delete(id);
    res.clearCookie(FLOW, COOKIE);
    return flow;
  }
  async function establish(req, res, result, onSuccess, onFailure) {
    const token = result?.data?.access_token;
    const seconds = result?.data?.expires_in;
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) ||
        token.length > 8000 || !Number.isFinite(seconds) || seconds <= 0) return onFailure();
    // Reuse the reviewed server identity boundary before issuing a cookie.
    // Capture only its sanitized result; provider token never goes to browser.
    const check = { headers: { authorization: 'Bearer ' + token } };
    let accepted = false;
    const sink = { set() { return this; }, status() { return this; }, json() { return this; } };
    await verify(check, sink, () => { accepted = true; });
    if (!accepted) return onFailure();
    const old = readCookie(req, SESSION);
    if (get(sessions, old)) return onFailure(); // sign out before changing account
    const maxAge = Math.min(seconds * 1000, 60 * 60_000);
    const id = put(sessions, { token, subject: check.identity.subject, expires: now() + maxAge, viewId: random() });
    if (!id) return onFailure();
    guestBroker.clear(req,res);
    res.cookie(SESSION, id, { ...COOKIE, maxAge });
    return onSuccess(get(sessions, id));
  }
  app.get('/api/app-runtime',(req,res)=>res.json({runtime:'account'}));
  app.get('/api/account/config', (req, res) => res.json({
    configured: !!provider, google: !!provider?.google, email: !!provider?.email,
    password: !!provider?.password, storageReady: !!(provider && workspaceRepository),
    ...(provider?.registration?{registration:true}:{}),
    ...(recoveryEnabled?{recovery:true}:{}),
  }));
  const sessionView = session => ({ verified: true, storageReady: !!workspaceRepository,
    ...(workspaceRepository ? { workspaceSession: session.viewId } : {}) });
  async function withSession(req, res, handler) {
    const id = readCookie(req, SESSION);
    const session = get(sessions, id);
    if (!session) { res.clearCookie(SESSION, COOKIE); return deny(res, 401, 'authentication_required'); }
    req.headers.authorization = 'Bearer ' + session.token;
    // Invalid provider sessions must not leave an opaque cookie that blocks
    // starting a fresh sign-in. Network failures remain retryable.
    const resultSink = {
      set: (...args) => { res.set(...args); return resultSink; },
      status: status => {
        if (status === 401 || status === 403) {
          sessions.delete(id);
          brokerPreview?.endSession(session);
          res.clearCookie(SESSION, COOKIE);
        }
        res.status(status);
        return resultSink;
      },
      json: value => res.json(value),
    };
    return verify(req, resultSink, () => {
      if (req.identity.subject !== session.subject || !get(sessions, id)) {
        sessions.delete(id);
        brokerPreview?.endSession(session);
        res.clearCookie(SESSION, COOKIE);
        return deny(res, 401, 'invalid_session');
      }
      return handler(session, id);
    });
  }
  // Canonical shell bootstrap: no cookie means local access, not a verified user.
  // The opaque per-login view is a cache scope, not an authorization credential.
  app.get('/api/account/identity', (req, res) => {
    if (!hasAccountCookie(req)) return res.json({ kind: 'local' });
    if (!provider) {
      res.clearCookie(SESSION, COOKIE);
      return deny(res, 401, 'authentication_required');
    }
    return available(req, res, () => withSession(req, res, session =>
      res.json({ kind: 'verified', sessionKey: session.viewId, expiresAt: session.expires, storageReady: !!workspaceRepository, ...(adminRuntime?.canRead(session.subject)?{admin:true}:{}) })));
  });
  app.get('/api/account/session', available, (req, res) => withSession(req, res, session => res.json(sessionView(session))));
  if (workspaceRepository) mountWorkspaceRoutes(app, async (req, res, action) => available(req, res, () =>
    withSession(req, res, async (session, id) => {
      if (req.headers['x-workspace-session'] !== session.viewId) return deny(res, 409, 'workspace_session_changed');
      if (Object.keys(req.query).length || req.headers['x-user-id'] !== undefined || req.headers['x-owner'] !== undefined) {
        return deny(res, 400, 'invalid_input');
      }
      try {
        const scoped = workspaceRepository.forIdentity({ subject: req.identity.subject, token: session.token });
        if(section&&req.path==='/api/account/workspace/broker/start'&&req.headers.host.startsWith('localhost:'))return deny(res,400,'broker_callback_host');
        const result = await action(scoped, req.body, session);
        if (!get(sessions, id)) return deny(res, 401, 'invalid_session');
        return res.json(result);
      } catch (error) {
        const statuses = new Set([400, 401, 403, 409, 503]);
        const codes = new Set(['invalid_input','invalid_symbol','invalid_decimal','invalid_revision','invalid_rows',
          'duplicate_symbol','capacity','capacity_review_required','conflict','authentication_required','storage_unavailable','rules_storage_not_configured',
          'invalid_csv','preview_conflict','preview_changed','broker_not_connected','broker_callback_invalid','broker_approval_required','broker_unavailable','broker_invalid_token']);
        return deny(res, statuses.has(error?.status) && codes.has(error?.code) ? error.status : 503,
          codes.has(error?.code) ? error.code : 'storage_unavailable');
      }
    })), brokerPreview, adminPreview, section ? null : marketPreview);
  // Real control center is a separate, local-only verified session boundary.
  if(section&&adminRuntime){
    const control=(req,res,action)=>available(req,res,()=>withSession(req,res,async(session,id)=>{
      if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||req.get('forwarded')||req.get('x-forwarded-for')||req.get('x-forwarded-host'))return deny(res,403,'admin_forbidden');
      if(req.headers['x-workspace-session']!==session.viewId)return deny(res,409,'workspace_session_changed');
      if(Object.keys(req.query).length||!adminRuntime.canRead(session.subject))return deny(res,403,'admin_forbidden');
      try{const result=action(session.subject,req.body);if(!get(sessions,id))return deny(res,401,'authentication_required');return res.json(result);}
      catch(error){return deny(res,[400,403,409,503].includes(error.status)?error.status:503,['invalid_input','conflict','admin_forbidden','admin_unavailable'].includes(error.code)?error.code:'admin_unavailable');}
    }));
    app.get('/api/account/control-center',(req,res)=>control(req,res,subject=>adminRuntime.read(subject)));
    app.post('/api/account/control-center',(req,res)=>control(req,res,(subject,body)=>adminRuntime.update(subject,body)));
    app.get('/api/account/control-center/diagnostics',(req,res)=>control(req,res,()=>require('../utils/provider-audit').recentAudit()));
    app.get('/api/account/control-center/access',(req,res)=>control(req,res,subject=>adminRuntime.access.read(subject)));
    app.post('/api/account/control-center/access',(req,res)=>control(req,res,(subject,body)=>adminRuntime.access.action(subject,body)));
  }
  // Admin preview is separately authorised and never receives a portfolio repository.
  // The real account entry does not inject this synthetic service.
  if (workspaceRepository && adminPreview) app.get('/api/account/admin', available, (req,res) =>
    withSession(req,res,async (session,id) => {
      if (req.headers['x-workspace-session'] !== session.viewId) return deny(res,409,'workspace_session_changed');
      if (Object.keys(req.query).length || req.headers['x-user-id'] !== undefined || req.headers['x-owner'] !== undefined || req.headers['x-role'] !== undefined) return deny(res,400,'invalid_input');
      try {
        if (!adminPreview.canRead(session.subject)) return deny(res,403,'admin_forbidden');
        const result=adminPreview.read(session.subject);
        if (!get(sessions,id)) return deny(res,401,'authentication_required');
        return res.json(result);
      } catch { return deny(res,503,'admin_unavailable'); }
    }));
  if (workspaceRepository && brokerPreview) app.get('/account/broker-preview/callback', available, (req,res) =>
    withSession(req,res,async (session,id) => {
      try { await brokerPreview.complete(session,req.query); if(!get(sessions,id)){brokerPreview.endSession(session);return res.redirect(303,brokerHomeFor(req)+'?broker=failed');} return res.redirect(303,brokerHomeFor(req)); }
      catch (error) {
        // Never expose provider error messages, callback query values or tokens.
        const reasons={
          broker_callback_invalid_intent:'intent_expired',
          broker_callback_invalid_state:'state_mismatch',
          broker_callback_invalid_parameters:'parameters_invalid',
          broker_callback_invalid_owner:'owner_mismatch',
          broker_session_rejected:'exchange_rejected',
          broker_unavailable:'exchange_unavailable',
          broker_approval_required:'account_not_enabled',
          broker_invalid_token:'parameters_invalid',
        };
        const reason=Object.hasOwn(reasons,error?.code)?reasons[error.code]:'failed';
        return res.redirect(303,brokerHomeFor(req)+'?broker='+reason);
      }
    }));
  app.post('/api/account/google', available, limit, (req, res) => {
    if (!provider.google) return deny(res, 403, 'method_disabled');
    if (get(sessions, readCookie(req, SESSION))) return deny(res, 409, 'sign_out_first');
    const verifier = random();
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    if (!startFlow(req, res, { kind: 'google', verifier })) return deny(res, 503, 'try_later');
    const callbackOrigin=section&&req.headers.host.startsWith('localhost:')?'http://localhost:5000':origin;
    return res.json({ redirect: provider.googleUrl(challenge, callbackOrigin + '/account/callback') });
  });
  app.get('/account/callback', async (req, res) => {
    const flow = consumeFlow(req, res);
    const failed = () => res.redirect(303, homeFor(req)+'?status=failed');
    if (!provider?.google || flow?.kind !== 'google' || typeof req.query.code !== 'string' ||
        !req.query.code || req.query.code.length > 1024 || req.query.error ||
        get(sessions, readCookie(req, SESSION))) return failed();
    try {
      return await establish(req, res, await provider.exchange(req.query.code, flow.verifier),
        () => res.redirect(303, signedInHomeFor(req)), failed);
    } catch { return failed(); }
  });
  // Recovery never establishes an application session.
  app.post('/api/account/recovery', available, limit, async (req,res)=>{
    if(!recoveryEnabled)return deny(res,403,'method_disabled');
    if(get(sessions,readCookie(req,SESSION)))return deny(res,409,'sign_out_first');
    const email=typeof req.body?.email==='string'?req.body.email.trim().toLowerCase():'';
    if(Object.keys(req.body||{}).length!==1||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return deny(res,400,'invalid_email');
    const verifier=random();
    if(!startFlow(req,res,{kind:'recovery',email,verifier,returnOrigin:recoveryOrigin(req)}))return deny(res,503,'try_later');
    try{
      const result=await provider.recover(email,createHash('sha256').update(verifier).digest('base64url'),recoveryOrigin(req)+'/account/recovery/callback');
      if(result?.error&&![400,404,422].includes(result.error.status))return deny(res,503,'auth_unavailable');
      return res.json({accepted:true});
    }catch{return deny(res,503,'auth_unavailable');}
  });
  app.get('/account/recovery/callback',async(req,res)=>{
    const failed=()=>res.redirect(303,recoveryPage(req)+'?status=failed');
    const flow=get(flows,readCookie(req,FLOW));
    if(!recoveryEnabled||flow?.kind!=='recovery'||flow.returnOrigin!==recoveryOrigin(req)||get(sessions,readCookie(req,SESSION)))return failed();
    consumeFlow(req,res);
    if(typeof req.query.code!=='string'||!req.query.code||req.query.code.length>1024||req.query.error)return failed();
    try{
      const result=await provider.exchange(req.query.code,flow.verifier);
      const token=result?.data?.access_token, seconds=result?.data?.expires_in;
      if(result?.error||typeof token!=='string'||token.length>8000||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)||!Number.isFinite(seconds)||seconds<=0)return failed();
      const user=await provider.getUser(token);
      const subject=user?.data?.user?.id;
      if(user?.error||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(subject||'')||user.data.user.role!=='authenticated'||user.data.user.is_anonymous!==false||!user.data.user.email_confirmed_at||user.data.user.email?.toLowerCase()!==flow.email)return failed();
      const id=startFlow(req,res,{kind:'recovery-ready',token,subject,returnOrigin:flow.returnOrigin});
      if(!id)return failed();
      flows.get(id).expires=Math.min(now()+10*60_000,now()+seconds*1000);
      return res.redirect(303,recoveryPage(req));
    }catch{return failed();}
  });
  function recoveryFlow(req){
    const flow=get(flows,readCookie(req,FLOW));
    return recoveryEnabled&&flow?.kind==='recovery-ready'&&flow.returnOrigin===recoveryOrigin(req)&&!get(sessions,readCookie(req,SESSION))?flow:null;
  }
  app.get('/api/account/recovery/status',available,(req,res)=>res.json({ready:!!recoveryFlow(req)}));
  app.post('/api/account/recovery/update',available,limit,async(req,res)=>{
    const flow=recoveryFlow(req),password=req.body?.password;
    if(!flow||flow.busy)return deny(res,400,'invalid_recovery');
    if(Object.keys(req.body||{}).length!==1||typeof password!=='string'||password.length<8||password.length>1024)return deny(res,400,'invalid_password');
    flow.busy=true;
    try{
      const result=await provider.updatePassword(flow.token,password);
      if(result?.error){
        if([400,422].includes(result.error.status))return deny(res,400,'invalid_password');
        consumeFlow(req,res);return deny(res,503,'auth_unavailable');
      }
      consumeFlow(req,res);
      for(const [id,session] of sessions)if(session.subject===flow.subject){sessions.delete(id);brokerPreview?.endSession(session);}
      let revoked=false;
      try{revoked=!(await provider.revokeAll(flow.token))?.error;}catch{/* local sessions already invalidated */}
      return res.json({updated:true,revoked});
    }catch{consumeFlow(req,res);return deny(res,503,'auth_unavailable');}
    finally{flow.busy=false;}
  });
  app.post('/api/account/password', available, limit, async (req, res) => {
    if (!provider.password) return deny(res, 403, 'method_disabled');
    if (get(sessions, readCookie(req, SESSION))) return deny(res, 409, 'sign_out_first');
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof password !== 'string' || !password || password.length > 1024) return deny(res, 400, 'invalid_credentials');
    try {
      const result = await provider.signInPassword(email, password);
      if (result?.error) {
        return [400, 401, 403, 422].includes(result.error.status)
          ? deny(res, 401, 'invalid_credentials') : deny(res, 503, 'auth_unavailable');
      }
      consumeFlow(req, res);
      return await establish(req, res, result, session => res.json(sessionView(session)),
        () => deny(res, 401, 'invalid_credentials'));
    } catch { return deny(res, 503, 'auth_unavailable'); }
  });
  app.post(['/api/account/email','/api/account/register'], available, limit, async (req, res) => {
    const createAccount=req.path.toLowerCase().replace(/\/$/,'')==='/api/account/register';
    if(createAccount&&!provider.registration)return deny(res,403,'registration_disabled');
    if (!provider.email) return deny(res, 403, 'method_disabled');
    if (get(sessions, readCookie(req, SESSION))) return deny(res, 409, 'sign_out_first');
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return deny(res, 400, 'invalid_email');
    if (!startFlow(req, res, { kind: 'email', email })) return deny(res, 503, 'try_later');
    try {
      const result = await provider.sendEmail(email,createAccount);
      // Do not disclose whether an existing account is registered.
      if (result?.error && ![400, 422].includes(result.error.status)) return deny(res, 503, 'auth_unavailable');
      return res.json({ accepted: true });
    } catch { return deny(res, 503, 'auth_unavailable'); }
  });
  app.post('/api/account/email/verify', available, limit, async (req, res) => {
    if (!provider.email) return deny(res, 403, 'method_disabled');
    if (get(sessions, readCookie(req, SESSION))) return deny(res, 409, 'sign_out_first');
    const flow = get(flows, readCookie(req, FLOW));
    const token = req.body?.code;
    if (flow?.kind !== 'email' || typeof token !== 'string' || !/^\d{6,10}$/.test(token) ||
        ++flow.attempts > 5 || flow.busy) return deny(res, 400, 'invalid_code');
    flow.busy = true;
    try {
      const result = await provider.verifyEmail(flow.email, token);
      if (result?.error) return deny(res, 400, 'invalid_code');
      if (get(flows, readCookie(req, FLOW)) !== flow) return deny(res, 400, 'invalid_code');
      consumeFlow(req, res);
      return await establish(req, res, result, session => res.json(sessionView(session)),
        () => deny(res, 401, 'verified_account_required'));
    } catch { return deny(res, 503, 'auth_unavailable'); }
    finally { flow.busy = false; }
  });
  app.post('/api/account/sign-out', available, async (req, res) => {
    const id = readCookie(req, SESSION);
    const session = get(sessions, id);
    sessions.delete(id);
    brokerPreview?.endSession(session);
    consumeFlow(req, res);
    res.clearCookie(SESSION, COOKIE);
    let revoked = !id;
    try { if (session) revoked = !(await provider.logout(session.token))?.error; } catch { revoked = false; }
    return res.json({ signedOut: true, revoked });
  });
  if(section){
    // The parent application's original SPA owns every UI route. This app is API/callback only.
  }else if(canonical){
    const uiRoutes=['/','/my-stocks','/portfolio','/settings','/alerts','/opportunities','/scanner','/radar','/heatmap','/filter','/strategies','/backtest','/journal','/trades','/attribution','/dashboard'];
    app.get(uiRoutes,(req,res)=>res.sendFile(path.join(buildDir,'index.html')));
    app.get(['/account','/account.html'],(req,res)=>res.redirect(302,accountHome));
  }else{
    app.get('/', (req, res) => res.redirect(302, '/account'));
    app.get(['/account', '/account.html'], (req, res) => res.sendFile(path.join(buildDir, 'account.html')));
  }
  app.use('/assets', express.static(path.join(buildDir, 'assets'), { index: false, redirect: false }));
  app.use((req, res) => deny(res, 404, 'route_unavailable'));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    return deny(res, err?.status === 400 || err?.status === 413 ? err.status : 503, 'request_unavailable');
  });
  return app;
}
module.exports = { createHostedAuthApp };
