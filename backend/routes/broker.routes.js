const express = require('express');
const router = express.Router();
const broker = require('../services/profile-broker.service');
const profiles = require('../middleware/profile-auth');
const {isOwner} = require('../middleware/owner-auth');
const logger = require('../utils/logger');
const safeError = require('../utils/safe-error');
const {enabled:controlEnabled,getRuntimeControls}=require('../config/runtime-controls');
const cookieName = 'broker_state';
const cookiePath = '/api/broker/callback';
const cookieOptions = cfg => ({httpOnly:true,secure:cfg.secure,sameSite:'lax',path:cookiePath});
router.use((req,res,next)=>{res.set('Cache-Control','no-store');res.set('Referrer-Policy','no-referrer');next();});
function profile(req,res,next) {
  const name = req.get('x-profile'), token = req.get('x-profile-token');
  if (!name || !profiles.verify(name,token)) return res.status(401).json({success:false,error:'Sign in with a verified app profile first'});
  req.brokerProfile=name;
  next();
}
function expectedBroker(name){
  if(name===process.env.OWNER_PROFILE||name.startsWith('guest-')||process.env.ENABLE_MULTI_PROFILE_BROKER!=='true'||process.env.PROFILE_KITE_MULTI_USER_APPROVAL_ACK!=='true'||!controlEnabled('memberBroker',false))return null;
  return getRuntimeControls()?.access.brokerId('named',name)||null;
}
function accept(name,userId){
  return name===process.env.OWNER_PROFILE?controlEnabled('personalBroker')&&(!process.env.HOSTED_KITE_CLIENT_ID||userId===process.env.HOSTED_KITE_CLIENT_ID):expectedBroker(name)===userId&&!!userId;
}
function allowed(req){return !!broker.settings()&&(isOwner(req)?controlEnabled('personalBroker'):!!expectedBroker(req.brokerProfile));}
// Status may explain why sign-in or configuration is needed without authorizing
// a connection. Never return credentials, session data or other users' identities.
router.get('/status',(req,res)=>{
  const name=req.get('x-profile'), token=req.get('x-profile-token');
  const verified=!!name && profiles.verify(name,token);
  const issues=broker.configurationIssues();
  const canInspect=process.env.NODE_ENV !== 'production' || (verified && isOwner(req));
  const unavailable=(reason,extra={})=>res.json({success:true,enabled:false,state:'unavailable',reason,...extra});
  if (issues.length) return unavailable('configuration_required',canInspect?{issues}:{});
  if (!verified) return unavailable('sign_in_required');
  req.brokerProfile=name;
  if (!allowed(req)) return unavailable('profile_not_authorized');
  return res.json({success:true,enabled:true,...broker.status(name,broker.settings(),id=>accept(name,id))});
});
router.post('/connect',profile,(req,res)=>{
  if (!allowed(req)) return res.status(403).json({success:false,error:'Broker connection is not enabled for this profile'});
  try {
    const cfg=broker.settings(), flow=broker.start(req.brokerProfile,req.get('x-profile-token'),cfg);
    res.cookie(cookieName,flow.state,{...cookieOptions(cfg),maxAge:600000});
    res.json({success:true,loginUrl:flow.url});
  } catch (_) { res.status(503).json({success:false,error:'Unable to start connection'}); }
});
router.get('/callback',async(req,res)=>{
  const cfg=broker.settings();
  if (!cfg) return res.status(503).send('Broker connection unavailable');
  const finish = result=>res.redirect(303,cfg.origin+'/?broker='+result);
  const cookie=(req.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  res.clearCookie(cookieName,cookieOptions(cfg));
  const state = typeof req.query.state==='string' ? req.query.state : typeof req.query.redirect_params==='string' ? new URLSearchParams(req.query.redirect_params).get('state') : null;
  const flow=broker.consume(state,cookie);
  if (!flow || !profiles.verify(flow.profile,flow.profileToken) || (flow.profile===process.env.OWNER_PROFILE?!controlEnabled('personalBroker'):!expectedBroker(flow.profile))) return finish('invalid');
  if (typeof req.query.request_token!=='string' || !req.query.request_token || req.query.request_token.length>2048) return finish('cancelled');
  try { await broker.exchange(flow.profile,req.query.request_token,cfg,id=>profiles.verify(flow.profile,flow.profileToken)&&accept(flow.profile,id)); return finish('connected'); }
  catch (error) { logger.warn('Broker exchange failed:',safeError(error)); return finish('failed'); }
});
router.get('/holdings',profile,async(req,res)=>{
  if (!allowed(req)) return res.status(403).json({success:false,error:'Broker connection unavailable'});
  try { res.json({success:true,...await broker.holdings(req.brokerProfile,broker.settings(),id=>profiles.verify(req.brokerProfile,req.get('x-profile-token'))&&accept(req.brokerProfile,id))}); }
  catch (error) { res.status(error.code==='broker_session_rejected'?409:503).json({success:false,error:'Holdings unavailable. Check your broker connection and reconnect if needed.'}); }
});
router.get('/activity',profile,async(req,res)=>{
  if(!allowed(req))return res.status(403).json({success:false,error:'Broker connection unavailable'});
  try{
    const result=await broker.activity(req.brokerProfile,broker.settings(),id=>profiles.verify(req.brokerProfile,req.get('x-profile-token'))&&accept(req.brokerProfile,id));
    return res.json({success:true,...result});
  }catch{return res.status(503).json({success:false,error:'Broker activity unavailable. Check the connection and retry.'});}
});
router.post('/end-session',profile,(req,res)=>{
  broker.endSession(req.brokerProfile);
  res.json({success:true});
});
router.post('/disconnect',profile,async(req,res)=>{
  if (!broker.settings()) return res.status(403).json({success:false,error:'Broker connection unavailable'});
  try { await broker.disconnect(req.brokerProfile,broker.settings());res.json({success:true}); }
  catch (_) { res.status(503).json({success:false,error:'Broker did not confirm revocation. Try again or log out in Kite.'}); }
});
module.exports=router;
