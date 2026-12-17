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
const { configureConsentBroker }=require('../broker-preview/personal');
const isAccountPath=path=>/^\/api\/account(?:\/|$)/i.test(path)||/^\/account\/(?:callback|recovery\/callback|broker-preview\/callback|guest-broker\/callback)\/?$/i.test(path);
function mountAccountSection(app,accountApp){
  const read=require('../services/observations').createObservations(accountApp?.locals.sharedMarket);
  const encoded=new WeakMap();
  app.get('/api/account/observations',async(req,res)=>{
    res.set('Cache-Control','no-store');
    try{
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
  // Existing personal-only environment bindings are intentionally not used here.
  brokerPreview=optional('broker connection',()=>configureConsentBroker(env,workspaceRepository));
  marketPreview=optional('account market observations',()=>configureMarketPreview(env));
  return createHostedAuthApp({provider,workspaceRepository,brokerPreview,marketPreview,shareMarket:env.HOSTED_EOD_SHARED_ACK==='true',section:true,devOrigin:'http://127.0.0.1:3000',origin:'http://127.0.0.1:5000'});
}
module.exports={isAccountPath,mountAccountSection,createLocalAccountSection};
