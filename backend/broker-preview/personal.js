'use strict';
// Local personal-use test only. Exactly one approved app UUID and one Kite ID.
// Memory-only token; never persist, log, return to browser or reuse legacy data.
const { randomBytes } = require('node:crypto');
const { UUID, fail } = require('../workspace/contract');
const { createKiteReadOnlyAdapter } = require('./kite-readonly');
function createPersonalBroker({owner,brokerUserId,adapter,now=Date.now}) {
  if (!UUID.test(owner||'') || !/^[A-Z0-9]{2,20}$/.test(brokerUserId||'') || !adapter) throw new Error('Invalid personal broker binding');
  let slot=null;
  const valid=c=>c?.subject===owner && /^[A-Za-z0-9_-]{43}$/.test(c.viewId||'') && Number.isFinite(c.expires) && c.expires>now();
  function check(c){if(!valid(c))throw fail('broker_approval_required',403);}
  function prune(){if(slot&&slot.expires<=now())slot=null;}
  const owned=c=>slot?.viewId===c.viewId;
  function status(c){
    prune();
    if(!valid(c))return {available:false,synthetic:false,state:'approval_required',reason:'owner_not_enabled'};
    if(slot&&!owned(c))return {available:false,synthetic:false,state:'unavailable',reason:'other_login_active'};
    return {available:true,synthetic:false,state:owned(c)&&slot.phase==='connected'?'connected':'disconnected'};
  }
  // Token expiry at next 06:00 IST, capped by the app login lifetime.
  function expiry(){
    const ist=new Date(now()+19800000);
    return Date.UTC(ist.getUTCFullYear(),ist.getUTCMonth(),ist.getUTCDate()+1,0,30);
  }
  async function discard(token){try{await adapter.revoke(token);}catch{/* no token or raw error returned */}}
  return Object.freeze({
    status,
    start(c){
      check(c);prune();
      if(slot&&(!owned(c)||slot.phase!=='pending'))throw fail('conflict',409);
      const state=randomBytes(32).toString('base64url');
      slot={viewId:c.viewId,state,phase:'pending',expires:Math.min(c.expires,now()+300000)};
      return {redirect:adapter.loginUrl(state)};
    },
    async complete(c,q){
      check(c);prune();
      if(!owned(c)||slot.phase!=='pending')throw fail('broker_callback_invalid_intent',400);
      if(typeof q.state!=='string'||q.state!==slot.state)throw fail('broker_callback_invalid_state',400);
      // Kite's real callback can include type=login, in addition to action=login.
      // Accept this exact optional value; reject duplicate/unknown parameters.
      if(q.status!=='success'||q.action!=='login'||(q.type!==undefined&&q.type!=='login')||
        typeof q.request_token!=='string'||!/^[A-Za-z0-9_-]{1,256}$/.test(q.request_token)||
        Object.keys(q).some(k=>!['state','status','action','type','request_token'].includes(k)))throw fail('broker_callback_invalid_parameters',400);
      const intent=slot;intent.phase='exchanging';
      try{
        const result=await adapter.exchange(q.request_token);
        if(slot!==intent||!valid(c)||intent.expires<=now()||result.brokerUserId!==brokerUserId){
          await discard(result.accessToken);
          throw fail(result.brokerUserId!==brokerUserId?'broker_callback_invalid_owner':'broker_callback_invalid_intent',400);
        }
        slot={viewId:c.viewId,phase:'connected',token:result.accessToken,expires:Math.min(c.expires,expiry())};
        return status(c);
      }catch(error){if(slot===intent)slot=null;throw error;}
    },
    async holdings(c){
      check(c);prune();
      if(!owned(c)||slot.phase!=='connected')throw fail('broker_not_connected',409);
      const active=slot;
      let rows;
      try{rows=await adapter.holdings(active.token);}
      catch(error){
        if(error.code==='broker_session_rejected'){
          if(slot===active)slot=null;
          throw fail('broker_not_connected',409);
        }
        throw error;
      }
      if(slot!==active||!valid(c)||active.expires<=now())throw fail('broker_not_connected',409);
      return {synthetic:false,holdings:rows};
    },
    async disconnect(c){
      check(c);prune();
      if(!owned(c))return status(c);
      if(slot.phase==='exchanging'||slot.phase==='revoking')throw fail('conflict',409);
      if(slot.phase==='pending'){slot=null;return status(c);}
      const active=slot;active.phase='revoking';
      try{await adapter.revoke(active.token);}
      catch(error){
        if(slot===active){
          if(error.code==='broker_session_rejected')slot=null;
          else active.phase='connected';
        }
        if(error.code!=='broker_session_rejected')throw error;
      }
      if(slot===active)slot=null;
      return status(c);
    },
    endSession(c){
      if(c&&owned(c))slot=null;
      // Explicit Disconnect revokes upstream; signout/expiry/restart discard
      // locally only. User can revoke via official Kite if needed.
    },
  });
}
function configurePersonalBroker(env,workspace,request=fetch){
  if(env.HOSTED_KITE_PERSONAL_ENABLED!=='true')return null;
  if(!workspace||env.HOSTED_KITE_PERSONAL_USE_ACK!=='true'||env.NODE_ENV==='production'||
     !UUID.test(env.HOSTED_KITE_OWNER_UUID||'')||! /^[A-Z0-9]{2,20}$/.test(env.HOSTED_KITE_CLIENT_ID||''))throw new Error('Personal Kite preview requires accepted workspace, private owner binding and personal-use acknowledgement.');
  return createPersonalBroker({owner:env.HOSTED_KITE_OWNER_UUID.toLowerCase(),brokerUserId:env.HOSTED_KITE_CLIENT_ID,
    adapter:createKiteReadOnlyAdapter({apiKey:env.HOSTED_KITE_API_KEY,apiSecret:env.HOSTED_KITE_API_SECRET,request})});
}
module.exports={createPersonalBroker,configurePersonalBroker};
