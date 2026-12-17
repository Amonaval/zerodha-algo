// Isolated, read-only Kite session store. Never install a profile token into the
// legacy global Kite instance. Enable only after a registered HTTPS callback and
// the broker's application approval. The encryption key is not in the data volume.
const crypto = require('crypto');
const {createKiteReadOnlyAdapter}=require('../broker-preview/kite-readonly');
const { KiteConnect } = require('kiteconnect');
const {auditedRequest}=require('../utils/provider-audit');
// No token files. Existing installations must reconnect after restart.
const sessions=new Map(), exchanging=new Map();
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
function read(profile,cfg) {
  const entry=sessions.get(profile);
  if(!entry)return null;
  if(entry.expiresAt<=Date.now()){sessions.delete(profile);return null;}
  try{return unseal(profile,entry.box,cfg.key);}catch{return null;}
}
function cancelPending(profile){
  exchanging.delete(profile);
  for(const [key,p] of pending)if(p.profile===profile)pending.delete(key);
}
function endSession(profile){
  cancelPending(profile);
  sessions.delete(profile);
}
function start(profile, profileToken, cfg) {
  if(revoking.has(profile))throw Error('Disconnect pending');
  exchanging.delete(profile);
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
  if(revoking.has(profile))throw Error('Disconnect pending');
  const attempt=Symbol();
  exchanging.set(profile,attempt);
  try {
    const s=await auditedRequest('kite','legacy-token-exchange',()=>client(cfg).generateSession(requestToken,cfg.secret));
    if(!s?.access_token||!s.user_id)throw Error('Invalid broker response');
    if(exchanging.get(profile)!==attempt||!accept(s.user_id)){
      try{await auditedRequest('kite','legacy-revoke',()=>client(cfg,s.access_token).invalidateAccessToken());}catch{}
      throw Error('Broker identity not approved');
    }
    const expiresAt=expiry(),connectedAt=Date.now();
    for(const [name,entry] of sessions)if(entry.expiresAt<=connectedAt)sessions.delete(name);
    const box=seal(profile,{token:s.access_token,userId:s.user_id,expiresAt,connectedAt},cfg.key);
    sessions.set(profile,{box,expiresAt});
  }finally{if(exchanging.get(profile)===attempt)exchanging.delete(profile);}
}
function status(profile,cfg,accept=()=>true) {
  const stored = cfg && !revoking.has(profile) && read(profile,cfg);
  const s=stored&&accept(stored.userId)?stored:null;
  return s ? {state:'saved',expiresAt:s.expiresAt,connectedAt:s.connectedAt} : {state:'disconnected'};
}
async function readReport(kind,profile,cfg,accept=()=>true) {
  const entry=sessions.get(profile),s=read(profile,cfg);
  if(!s||revoking.has(profile)||!accept(s.userId))throw Error('Reconnect Zerodha');
  const adapter=createKiteReadOnlyAdapter({apiKey:cfg.apiKey,apiSecret:cfg.secret});
  let result;
  try{result=await adapter[kind](s.token);}
  catch(error){
    if(error.code==='broker_session_rejected'&&sessions.get(profile)===entry)sessions.delete(profile);
    throw error;
  }
  if(sessions.get(profile)!==entry||revoking.has(profile)||s.expiresAt<=Date.now()||!accept(s.userId))
    throw Error('Broker privilege revoked');
  return {...(kind==='holdings'?{data:result}:{...result,synthetic:false}),connectedAt:s.connectedAt,expiresAt:s.expiresAt};
}
const holdings=(...args)=>readReport('holdings',...args);
const activity=(...args)=>readReport('activity',...args);
async function disconnect(profile,cfg) {
  if(revoking.has(profile))throw Error('Disconnect already pending');
  cancelPending(profile);
  const s = read(profile,cfg);
  revoking.add(profile);
  try{
    if(s)await auditedRequest('kite','legacy-revoke',()=>client(cfg,s.token).invalidateAccessToken());
    const current=read(profile,cfg);
    if(!current||(current.token===s?.token&&current.connectedAt===s?.connectedAt))sessions.delete(profile);
  }finally{revoking.delete(profile);}
}
module.exports = {configurationIssues,settings,start,consume,exchange,status,holdings,activity,disconnect,endSession,seal,unseal,expiry};
