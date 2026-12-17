// Isolated, read-only Kite session store. Never install a profile token into the
// legacy global Kite instance. Enable only after a registered HTTPS callback and
// the broker's application approval. The encryption key is not in the data volume.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { KiteConnect } = require('kiteconnect');
const {auditedRequest}=require('../utils/provider-audit');
const root = path.join(__dirname, '../../data/broker-sessions');
const pending = new Map();
const revoking = new Set();
const MAX_AGE = 10 * 60 * 1000;
function configurationIssues(env = process.env) {
  const issues = [];
  if (env.ENABLE_PROFILE_BROKER !== 'true') issues.push('ENABLE_PROFILE_BROKER must be true');
  if (!env.PROFILE_KITE_API_KEY?.trim()) issues.push('PROFILE_KITE_API_KEY is missing');
  if (!env.PROFILE_KITE_API_SECRET?.trim()) issues.push('PROFILE_KITE_API_SECRET is missing');
  if (!/^[0-9a-f]{64}$/i.test(env.BROKER_SESSION_KEY || '')) issues.push('BROKER_SESSION_KEY must be 64 hexadecimal characters');
  try {
    const app = new URL(env.PUBLIC_APP_ORIGIN);
    const local = env.NODE_ENV !== 'production' && ['localhost','127.0.0.1'].includes(app.hostname);
    if (app.username || app.password || app.pathname !== '/' || app.search || app.hash ||
        (app.protocol !== 'https:' && !(local && app.protocol === 'http:'))) throw new Error('Invalid origin');
  } catch (_) { issues.push('PUBLIC_APP_ORIGIN must be an HTTPS origin (HTTP localhost allowed in development)'); }
  if (env.ENABLE_MULTI_PROFILE_BROKER !== 'true' && !/^[a-z0-9_-]{2,30}$/.test(env.OWNER_PROFILE || '')) issues.push('OWNER_PROFILE must identify the owner profile');
  return issues;
}
function settings() {
  if (configurationIssues().length) return null;
  const app = new URL(process.env.PUBLIC_APP_ORIGIN);
  return { apiKey: process.env.PROFILE_KITE_API_KEY, secret: process.env.PROFILE_KITE_API_SECRET,
    key: Buffer.from(process.env.BROKER_SESSION_KEY,'hex'), origin: app.origin, secure: app.protocol === 'https:' };
}
function file(profile) {
  if (!/^[a-z0-9_-]{1,30}$/i.test(profile)) throw new Error('Invalid profile');
  return path.join(root, profile + '.json');
}
function seal(profile, value, key) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(profile));
  const data = Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);
  return { iv: iv.toString('hex'), tag: cipher.getAuthTag().toString('hex'), data: data.toString('base64') };
}
function unseal(profile, envelope, key) {
  const decipher = crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(envelope.iv,'hex'));
  decipher.setAAD(Buffer.from(profile));
  decipher.setAuthTag(Buffer.from(envelope.tag,'hex'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(envelope.data,'base64')),decipher.final()]).toString('utf8'));
}
function expiry(now = Date.now()) {
  const ist = new Date(now + 19800000);
  return Date.UTC(ist.getUTCFullYear(),ist.getUTCMonth(),ist.getUTCDate()+1,0,30);
}
function read(profile, cfg) {
  try {
    const s = unseal(profile,JSON.parse(fs.readFileSync(file(profile),'utf8')),cfg.key);
    if (s.expiresAt <= Date.now()) { fs.rmSync(file(profile),{force:true}); return null; }
    return s;
  } catch (_) { return null; }
}
function save(profile, value, cfg) {
  fs.mkdirSync(root,{recursive:true,mode:0o700});
  const dest = file(profile), tmp = dest + '.' + crypto.randomBytes(8).toString('hex') + '.tmp';
  try { fs.writeFileSync(tmp,JSON.stringify(seal(profile,value,cfg.key)),{mode:0o600,flag:'wx'}); fs.renameSync(tmp,dest); }
  finally { fs.rmSync(tmp,{force:true}); }
}
function start(profile, profileToken, cfg) {
  for (const [key,p] of pending) if (p.expires <= Date.now() || p.profile === profile) pending.delete(key);
  if (pending.size >= 200) throw new Error('Connection queue busy');
  const state = crypto.randomBytes(32).toString('hex');
  pending.set(state,{profile,profileToken,expires:Date.now()+MAX_AGE});
  const url = new URL('https://kite.zerodha.com/connect/login');
  url.searchParams.set('v','3'); url.searchParams.set('api_key',cfg.apiKey);
  url.searchParams.set('redirect_params',new URLSearchParams({state}).toString());
  return {state,url:url.toString()};
}
function consume(state, cookie) {
  if (typeof state !== 'string' || !/^[0-9a-f]{64}$/.test(state) || cookie !== state) return null;
  const p = pending.get(state);
  pending.delete(state);
  return p && p.expires > Date.now() ? p : null;
}
function client(cfg,token) {
  const kite = new KiteConnect({api_key:cfg.apiKey,debug:false,timeout:10000});
  if (token) kite.setAccessToken(token);
  return kite;
}
async function exchange(profile, requestToken, cfg,accept=()=>true) {
  const s = await auditedRequest('kite','legacy-token-exchange',()=>client(cfg).generateSession(requestToken,cfg.secret));
  if (!s?.access_token || !s.user_id) throw new Error('Invalid broker response');
  if(!accept(s.user_id)){try{await auditedRequest('kite','legacy-revoke',()=>client(cfg,s.access_token).invalidateAccessToken());}catch{}throw Error('Broker identity not approved');}
  save(profile,{token:s.access_token,userId:s.user_id,expiresAt:expiry(),connectedAt:Date.now()},cfg);
}
function status(profile,cfg,accept=()=>true) {
  const stored = cfg && !revoking.has(profile) && read(profile,cfg);
  const s=stored&&accept(stored.userId)?stored:null;
  return s ? {state:'saved',expiresAt:s.expiresAt,connectedAt:s.connectedAt} : {state:'disconnected'};
}
async function holdings(profile,cfg,accept=()=>true) {
  const s = read(profile,cfg); if (!s||revoking.has(profile)||!accept(s.userId)) throw new Error('Reconnect Zerodha');
  const rows = await auditedRequest('kite','legacy-holdings',()=>client(cfg,s.token).getHoldings());
  const current=read(profile,cfg);
  if(!current||revoking.has(profile)||current.token!==s.token||current.userId!==s.userId||current.connectedAt!==s.connectedAt||!accept(s.userId))throw Error('Broker privilege revoked');
  const {brokerHolding}=require('../broker-preview/kite-readonly');
  return {data:rows.map(brokerHolding),connectedAt:s.connectedAt,expiresAt:s.expiresAt};
}
async function activity(profile,cfg,accept=()=>true) {
  const s=read(profile,cfg);
  if(!s||revoking.has(profile)||!accept(s.userId))throw Error('Reconnect Zerodha');
  const {createKiteReadOnlyAdapter}=require('../broker-preview/kite-readonly');
  let result;
  try{result=await createKiteReadOnlyAdapter({apiKey:cfg.apiKey,apiSecret:cfg.secret}).activity(s.token);}
  catch(error){
    const current=read(profile,cfg);
    if(error.code==='broker_session_rejected'&&current?.token===s.token&&current.connectedAt===s.connectedAt)
      fs.rmSync(file(profile),{force:true});
    throw error;
  }
  const current=read(profile,cfg);
  if(!current||revoking.has(profile)||current.token!==s.token||current.userId!==s.userId||
    current.connectedAt!==s.connectedAt||!accept(s.userId))throw Error('Broker privilege revoked');
  return {...result,synthetic:false,connectedAt:s.connectedAt,expiresAt:s.expiresAt};
}
async function disconnect(profile,cfg) {
  if(revoking.has(profile))throw Error('Disconnect already pending');
  const s = read(profile,cfg);
  revoking.add(profile);
  try{
    if(s)await auditedRequest('kite','legacy-revoke',()=>client(cfg,s.token).invalidateAccessToken());
    const current=read(profile,cfg);
    if(!current||(current.token===s?.token&&current.connectedAt===s?.connectedAt))fs.rmSync(file(profile),{force:true});
  }finally{revoking.delete(profile);}
}
module.exports = {configurationIssues,settings,start,consume,exchange,status,holdings,activity,disconnect,seal,unseal,expiry};
