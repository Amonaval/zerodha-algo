'use strict';
// Local personal-use test only. Exactly one approved app UUID and one Kite ID.
// Memory-only token; never persist, log, return to browser or reuse legacy data.
const { randomBytes } = require('node:crypto');
const { UUID, fail } = require('../workspace/contract');
const { createKiteReadOnlyAdapter } = require('./kite-readonly');
function createBoundBroker({owner,acceptBrokerUser,adapter,now=Date.now}) {
  if (!UUID.test(owner||'') || typeof acceptBrokerUser!=='function' || !adapter) throw new Error('Invalid broker binding');
  let slot=null;
  const valid=c=>c?.subject===owner && /^[A-Za-z0-9_-]{43}$/.test(c.viewId||'') && Number.isFinite(c.expires) && c.expires>now();
  function check(c){if(!valid(c))throw fail('broker_approval_required',403);}
  function prune(){if(slot&&slot.expires<=now())slot=null;}
  const owned=c=>slot?.viewId===c.viewId;
  function status(c){
    prune();
    if(!valid(c))return {available:false,synthetic:false,state:'approval_required',reason:'owner_not_enabled'};
    if(slot&&!owned(c))return {available:false,synthetic:false,state:'unavailable',reason:'other_login_active'};
    if(owned(c)&&slot.phase==='connected')return {available:true,synthetic:false,state:'connected',connectedAt:slot.connectedAt,expiresAt:slot.expires};
    return {available:true,synthetic:false,state:'disconnected'};
  }
  // Token expiry at next 06:00 IST, capped by the app login lifetime.
  function expiry(){
    const ist=new Date(now()+19800000);
    return Date.UTC(ist.getUTCFullYear(),ist.getUTCMonth(),ist.getUTCDate()+1,0,30);
  }
  async function discard(token){try{await adapter.revoke(token);}catch{/* no token or raw error returned */}}
  async function readBound(c,kind){
      check(c);prune();
      if(!owned(c)||slot.phase!=='connected')throw fail('broker_not_connected',409);
      const active=slot;
      let rows;
      try{rows=await adapter[kind](active.token);}
      catch(error){
        if(error.code==='broker_session_rejected'){
          if(slot===active)slot=null;
          throw fail('broker_not_connected',409);
        }
        throw error;
      }
      if(slot!==active||active.phase!=='connected'||!valid(c)||active.expires<=now())throw fail('broker_not_connected',409);
      return {...(kind==='holdings'?{holdings:rows}:rows),synthetic:false,connectedAt:active.connectedAt,expiresAt:active.expires};
  }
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
        if(slot!==intent||!valid(c)||intent.expires<=now()){
          await discard(result.accessToken);
          throw fail('broker_callback_invalid_intent',400);
        }
        if(!acceptBrokerUser(result.brokerUserId)){
          await discard(result.accessToken);
          throw fail('broker_callback_invalid_owner',400);
        }
        slot={viewId:c.viewId,phase:'connected',connectedAt:now(),token:result.accessToken,expires:Math.min(c.expires,expiry())};
        return status(c);
      }catch(error){if(slot===intent)slot=null;throw error;}
    },
    holdings:c=>readBound(c,'holdings'),
    activity:c=>readBound(c,'activity'),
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
function createPersonalBroker({owner,brokerUserId,adapter,now=Date.now}) {
  if(!/^[A-Z0-9]{2,20}$/.test(brokerUserId||''))throw new Error('Invalid personal broker binding');
  return createBoundBroker({owner,adapter,now,acceptBrokerUser:id=>id===brokerUserId});
}
// Reuse the exact same read-only connection lifecycle. An approved app's
// key pair is shared; the verified user authorizes their own broker identity.
// This bounded LOCAL preview deliberately has no durable identity vault.
function createConsentBroker({adapter,now=Date.now,maxAccounts=256,expectedBrokerUser=null}){
  const accounts=new Map(),byBroker=new Map(),bySubject=new Map();
  function valid(c){return UUID.test(c?.subject||'')&&/^[A-Za-z0-9_-]{43}$/.test(c?.viewId||'')&&Number.isFinite(c?.expires)&&c.expires>now();}
  function requireAccount(c,create=false,checkApproval=true){
    if(!valid(c))throw fail('authentication_required',401);
    if(checkApproval&&expectedBrokerUser&&!expectedBrokerUser(c.subject))throw fail('broker_approval_required',403);
    let service=accounts.get(c.subject);
    if(!service&&create){
      if(accounts.size>=maxAccounts)throw fail('capacity',409);
      const owner=c.subject;
      service=createBoundBroker({owner,adapter,now,acceptBrokerUser:id=>{
        if(!/^[A-Z0-9]{2,20}$/.test(id||'')||(expectedBrokerUser&&expectedBrokerUser(owner)!==id))return false;
        if(byBroker.has(id)&&byBroker.get(id)!==owner)return false;
        if(bySubject.has(owner)&&bySubject.get(owner)!==id)return false;
        byBroker.set(id,owner);bySubject.set(owner,id);return true;
      }});
      accounts.set(owner,service);
    }
    return service;
  }
  const wrap=status=>({...status,mode:'consent'});
  const status=c=>{
    const service=requireAccount(c);
    if(service&&expectedBrokerUser&&bySubject.has(c.subject)&&expectedBrokerUser(c.subject)!==bySubject.get(c.subject))
      return wrap({available:false,synthetic:false,state:'approval_required'});
    return wrap(service?.status(c)||{available:true,synthetic:false,state:'disconnected'});
  };
  return Object.freeze({
    status,start:c=>requireAccount(c,true).start(c),
    async complete(c,q){const service=requireAccount(c);if(!service)throw fail('broker_callback_invalid_intent',400);return wrap(await service.complete(c,q));},
    async holdings(c){const service=requireAccount(c);if(!service)throw fail('broker_not_connected',409);const check=()=>!expectedBrokerUser||expectedBrokerUser(c.subject)===bySubject.get(c.subject);if(!check())throw fail('broker_approval_required',403);const result=await service.holdings(c);if(!check())throw fail('broker_approval_required',403);return result;},
    async activity(c){const service=requireAccount(c);if(!service)throw fail('broker_not_connected',409);const check=()=>!expectedBrokerUser||expectedBrokerUser(c.subject)===bySubject.get(c.subject);if(!check())throw fail('broker_approval_required',403);const result=await service.activity(c);if(!check())throw fail('broker_approval_required',403);return result;},
    async disconnect(c){const service=requireAccount(c,false,false);return service?wrap(await service.disconnect(c)):wrap({available:false,synthetic:false,state:'disconnected'});},
    endSession(c){if(c)accounts.get(c.subject)?.endSession(c);}
  });
}
function configureConsentBroker(env,workspace,request=fetch,expectedBrokerUser=null){
  if(env.HOSTED_KITE_CONSENT_ENABLED!=='true')return null;
  if(!workspace||env.HOSTED_KITE_MULTI_USER_APPROVAL_ACK!=='true'||env.NODE_ENV==='production')throw new Error('Approved application consent preview requires workspace and provider approval.');
  return createConsentBroker({expectedBrokerUser,adapter:createKiteReadOnlyAdapter({apiKey:env.HOSTED_KITE_APP_KEY,apiSecret:env.HOSTED_KITE_APP_SECRET,request})});
}
function configurePersonalBroker(env,workspace,request=fetch){
  if(env.HOSTED_KITE_PERSONAL_ENABLED!=='true')return null;
  if(!workspace||env.HOSTED_KITE_PERSONAL_USE_ACK!=='true'||env.NODE_ENV==='production'||
     !UUID.test(env.HOSTED_KITE_OWNER_UUID||'')||! /^[A-Z0-9]{2,20}$/.test(env.HOSTED_KITE_CLIENT_ID||''))throw new Error('Personal Kite preview requires accepted workspace, private owner binding and personal-use acknowledgement.');
  return createPersonalBroker({owner:env.HOSTED_KITE_OWNER_UUID.toLowerCase(),brokerUserId:env.HOSTED_KITE_CLIENT_ID,
    adapter:createKiteReadOnlyAdapter({apiKey:env.HOSTED_KITE_API_KEY,apiSecret:env.HOSTED_KITE_API_SECRET,request})});
}
module.exports={createPersonalBroker,configurePersonalBroker,createConsentBroker,configureConsentBroker};
