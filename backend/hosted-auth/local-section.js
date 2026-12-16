'use strict';
// Optional additive account APIs. The existing legacy dashboard and profile
// routes are never dispatched into this app. Local trusted development only.
const { createHostedAuthApp }=require('./app');
const { createProvider }=require('./provider');
const { configureWorkspace }=require('../workspace/config');
const { configureMarketPreview }=require('../market-preview/service');
const { configureConsentBroker }=require('../broker-preview/personal');
const isAccountPath=path=>/^\/api\/account(?:\/|$)/i.test(path)||/^\/account\/(?:callback|broker-preview\/callback)\/?$/i.test(path);
function mountAccountSection(app,accountApp){
  app.use((req,res,next)=>{
    if(!isAccountPath(req.path))return next();
    return accountApp(req,res,()=>res.status(404).set('Cache-Control','no-store').json({code:'route_unavailable'}));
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
  return createHostedAuthApp({provider,workspaceRepository,brokerPreview,marketPreview,section:true,devOrigin:'http://127.0.0.1:3000',origin:'http://127.0.0.1:5000'});
}
module.exports={isAccountPath,mountAccountSection,createLocalAccountSection};
