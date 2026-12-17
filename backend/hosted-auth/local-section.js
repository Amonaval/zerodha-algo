'use strict';
// Optional additive account APIs. The existing legacy dashboard and profile
// routes are never dispatched into this app. Local trusted development only.
const {gzipSync}=require('node:zlib');
const {compactHistories}=require('../utils/portfolio-model.mjs');
const { createHostedAuthApp }=require('./app');
const { SESSION, hasAccountCookie }=require('./account-cookie');
const { createProvider }=require('./provider');
const { configureWorkspace }=require('../workspace/config');
const { configureMarketPreview }=require('../market-preview/service');
const { configureConsentBroker,configurePersonalBroker }=require('../broker-preview/personal');
const {localPersonalEnabled}=require('../services/daily-acquisition');
const {isDemoMode}=require('../config/kite.config');
const {getRuntimeControls,enabled:controlEnabled}=require('../config/runtime-controls');
const isAccountPath=path=>/^\/api\/account(?:\/|$)/i.test(path)||/^\/account\/(?:callback|recovery\/callback|broker-preview\/callback|guest-broker\/callback)\/?$/i.test(path);
function localResearchAllowed(req,accountApp){
  if(accountApp?.locals.personalDaily!==true)return false;
  const host=req.get('host');
  return /^(127\.0\.0\.1|localhost):(3000|5000)$/.test(host||'')&&
    ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)&&
    !req.get('forwarded')&&!req.get('x-forwarded-for')&&!req.get('x-forwarded-host')&&
    (!req.get('origin')||req.get('origin')==='http://'+host)&&
    !['cross-site','same-site'].includes(req.get('sec-fetch-site'));
}
function mountAccountSection(app,accountApp){
  const {createObservations,readRequestedObservations}=require('../services/observations');
  const read=createObservations(accountApp?.locals.sharedMarket);
  const researchAccess=req=>isDemoMode()||!controlEnabled('dailyResearch')||!controlEnabled('requestedResearch')?null:localResearchAllowed(req,accountApp)?'personal':
    process.env.SHARED_DAILY_APPROVED_ACK==='true'?'shared':null;
  app.get('/api/account/observations/symbols',async(req,res)=>{
    res.set('Cache-Control','no-store');
    const access=researchAccess(req);
    if(!access||req.get('x-equitysaar-research')!=='daily')return res.status(403).json({code:'observations_not_authorized'});
    const input=req.query.symbols;
    if(Object.keys(req.query).some(key=>key!=='symbols')||typeof input!=='string'||input.length>2625)
      return res.status(400).json({code:'invalid_symbols'});
    const symbols=input===''?[]:input.split(',');
    if(symbols.length>125||symbols.some(symbol=>!/^[A-Z0-9&-]{1,20}$/.test(symbol)))
      return res.status(400).json({code:'invalid_symbols'});
    try{
      const market=await readRequestedObservations(symbols,access==='personal');
      if(researchAccess(req)!==access)return res.status(403).json({code:'observations_not_authorized'});
      return res.json(compactHistories(market));
    }catch{return res.status(503).json({code:'observations_unavailable'});}
  });
  app.get('/api/account/launch-capabilities',(req,res)=>res.set('Cache-Control','no-store').json({samplePlayground:controlEnabled('samplePlayground')}));
  const sampleRead=createObservations(null,()=>true);
  app.get('/api/account/sample-observations',async(req,res)=>{
    res.set('Cache-Control','no-store');
    if(!controlEnabled('samplePlayground')||Object.keys(req.query).length)return res.status(403).json({code:'sample_unavailable'});
    try{const market=await sampleRead();return res.json(market?.synthetic===true?compactHistories(market):null);}
    catch{return res.status(503).json({code:'sample_unavailable'});}
  });
  const encoded=new WeakMap();
  app.get('/api/account/observations',async(req,res)=>{
    res.set('Cache-Control','no-store');
    const access=researchAccess(req);
    if(access)res.set('X-EquitySaar-Symbol-Research',access);
    try{
      if(!isDemoMode()&&!controlEnabled('dailyResearch'))return res.json(null);
      const market=await read();
      if(!market)return res.json(null);
      // Serialize only the immutable public bundle once per refresh.
      if(!encoded.has(market))encoded.set(market,{bytes:Buffer.from(JSON.stringify(compactHistories(market)))});
      const body=encoded.get(market);
      res.type('application/json').vary('Accept-Encoding');
      if(req.acceptsEncodings('gzip','identity')==='gzip'){
        body.gzip??=gzipSync(body.bytes,{level:1});
        return res.set('Content-Encoding','gzip').send(body.gzip);
      }
      res.send(body.bytes);
    }catch{res.status(503).json({code:'observations_unavailable'});}
  });
  app.use((req,res,next)=>{
    if(isAccountPath(req.path)){
      if(accountApp)return accountApp(req,res,()=>res.status(404).set('Cache-Control','no-store').json({code:'route_unavailable'}));
      if(req.method==='GET'&&/^\/api\/account\/identity\/?$/i.test(req.path)){
        res.set('Cache-Control','no-store');
        if(hasAccountCookie(req)){
          res.clearCookie(SESSION,{httpOnly:true,sameSite:'lax',path:'/'});
          return res.status(401).json({code:'authentication_required'});
        }
        return res.json({kind:'local'});
      }
      return next();
    }
    if(/^\/api(?:\/|$)/i.test(req.path)&&hasAccountCookie(req))
      return res.status(409).set('Cache-Control','no-store').json({code:'identity_conflict'});
    return next();
  });
}
function createLocalAccountSection(env=process.env,logger=console){
  if(env.NODE_ENV==='production'||env.EQUITYSAAR_LOCAL_ACCOUNT_SECTION!=='true'||String(env.PORT||5000)!=='5000')return null;
  let provider=null,workspaceRepository=null,brokerPreview=null,marketPreview=null;
  function optional(label,fn){try{return fn();}catch{logger.warn('Optional '+label+' is unavailable; the application remains usable.');return null;}}
  provider=optional('verified account sign-in',()=>createProvider(env));
  workspaceRepository=optional('account storage',()=>configureWorkspace(env,provider));
  const personal=optional('personal broker connection',()=>configurePersonalBroker(env,workspaceRepository));
  const expected=subject=>controlEnabled('memberBroker',false)?getRuntimeControls()?.access.brokerId('verified',subject):null;
  const consent=optional('broker connection',()=>configureConsentBroker(env,workspaceRepository,fetch,expected));
  marketPreview=optional('account market observations',()=>configureMarketPreview(env));
  if(personal||consent){
    const select=c=>personal&&c.subject===env.HOSTED_KITE_OWNER_UUID?.toLowerCase()?personal:consent;
    const permitted=c=>select(c)===personal?!!personal&&controlEnabled('personalBroker'):!!consent&&!!expected(c.subject);
    const denied=()=>{throw Object.assign(Error('broker_approval_required'),{code:'broker_approval_required',status:403});};
    brokerPreview={status:c=>permitted(c)?select(c).status(c):{available:false,synthetic:false,state:'approval_required',reason:'privilege_required'},
      start:c=>permitted(c)?select(c).start(c):denied(),
      async complete(c,q){if(!permitted(c))return denied();const service=select(c),result=await service.complete(c,q);if(!permitted(c)){service.endSession(c);return denied();}return result;},
      async holdings(c){if(!permitted(c))return denied();const result=await select(c).holdings(c);if(!permitted(c))return denied();return result;},
      async activity(c){if(!permitted(c))return denied();const result=await select(c).activity(c);if(!permitted(c))return denied();return result;},
      disconnect:c=>select(c)?.disconnect(c)||denied(),endSession:c=>select(c)?.endSession(c)};
  }
  const section=createHostedAuthApp({provider,workspaceRepository,brokerPreview,marketPreview,adminRuntime:getRuntimeControls(),shareMarket:env.HOSTED_EOD_SHARED_ACK==='true',section:true,devOrigin:'http://127.0.0.1:3000',origin:'http://127.0.0.1:5000'});
  section.locals.personalDaily=localPersonalEnabled(env);
  return section;
}
module.exports={isAccountPath,mountAccountSection,createLocalAccountSection};
