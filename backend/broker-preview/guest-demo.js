'use strict';
// Fixture-only consent lifecycle. Never accepts a real broker adapter or account repository.
// Profile IDs are local selection labels, not authorization. A server-issued opaque
// HttpOnly cookie owns the temporary synthetic connection.
const {randomBytes,randomUUID}=require('node:crypto');
const {createBrokerPreview}=require('./session');
const {UUID}=require('../workspace/contract');
const {hasAccountCookie}=require('../hosted-auth/account-cookie');
const COOKIE='es_guest_broker_demo';
const COOKIE_OPTIONS={httpOnly:true,sameSite:'lax',path:'/'};
const random=()=>randomBytes(32).toString('base64url');
const disconnected={available:true,synthetic:true,state:'disconnected'};
const disabled={available:false,synthetic:false,state:'approval_required',reason:'guest_disabled'};
function mountGuestBrokerDemo(app,{enabled=false,now=Date.now,home}){
  const broker=enabled?createBrokerPreview({now}):null;
  const sessions=new Map();
  const prefix='/api/account/guest-broker';
  const callback='/account/guest-broker/callback';
  const cookie=req=>{
    const matches=(req.headers.cookie||'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(COOKIE+'='));
    const value=matches.length===1?matches[0].slice(COOKIE.length+1):'';
    return /^[A-Za-z0-9_-]{43}$/.test(value)?value:'';
  };
  function prune(){
    for(const [id,session] of sessions)if(session.expires<=now()){
      broker?.endSession(session);sessions.delete(id);
    }
  }
  function clear(req,res){
    const id=cookie(req),session=sessions.get(id);
    if(session)broker?.endSession(session);
    sessions.delete(id);
    if(id)res.clearCookie(COOKIE,COOKIE_OPTIONS);
  }
  function context(req){prune();return sessions.get(cookie(req));}
  function guarded(req,res,next){
    if(hasAccountCookie(req)||req.headers.authorization!==undefined||req.headers['x-profile']!==undefined||req.headers['x-profile-token']!==undefined||req.headers['x-workspace-session']!==undefined)
      return res.status(409).json({code:'identity_conflict'});
    if(Object.keys(req.query).length||typeof req.headers['x-browser-profile']!=='string'||!UUID.test(req.headers['x-browser-profile']))
      return res.status(400).json({code:'invalid_input'});
    return next();
  }
  const matching=req=>{const session=context(req);return session?.profile===req.headers['x-browser-profile']?session:null;};
  app.get(prefix+'/status',guarded,(req,res)=>{
    if(!broker)return res.json(disabled);
    const session=matching(req);
    return res.json(session?broker.status(session):disconnected);
  });
  app.post(prefix+'/:action',guarded,(req,res)=>{
    if(!broker)return res.status(403).json({code:'broker_approval_required'});
    if(!req.body||Array.isArray(req.body)||typeof req.body!=='object'||Object.keys(req.body).length)return res.status(400).json({code:'invalid_input'});
    const action=req.params.action;
    try{
      let session=matching(req);
      if(action==='start'){
        if(!session){
          clear(req,res);prune();
          if(sessions.size>=256)return res.status(409).json({code:'capacity'});
          const id=random();
          session={subject:randomUUID(),viewId:random(),profile:req.headers['x-browser-profile'],expires:now()+15*60_000};
          sessions.set(id,session);
          res.cookie(COOKIE,id,{...COOKIE_OPTIONS,maxAge:15*60_000});
        }
        const result=broker.start(session);
        return res.json({redirect:result.redirect.replace('/account/broker-preview/callback',callback)});
      }
      if(action==='disconnect'){
        if(session)clear(req,res);
        return res.json(disconnected);
      }
      if(action==='holdings'){
        if(!session)return res.status(409).json({code:'broker_not_connected'});
        return res.json(broker.holdings(session));
      }
      return res.status(404).json({code:'route_unavailable'});
    }catch(error){
      return res.status(error?.code==='broker_not_connected'?409:400).json({code:error?.code==='broker_not_connected'?'broker_not_connected':'broker_unavailable'});
    }
  });
  app.get(callback,(req,res)=>{
    const destination=home(req);
    if(!broker||hasAccountCookie(req)||req.headers.authorization!==undefined)return res.redirect(303,destination+'?broker=failed');
    try{
      const session=context(req);
      if(!session)throw Error('No guest session');
      broker.complete(session,req.query);
      return res.redirect(303,destination);
    }catch{return res.redirect(303,destination+'?broker=failed');}
  });
  return {clear};
}
module.exports={mountGuestBrokerDemo};
