'use strict';
// Synthetic-only broker connection lifecycle. No Kite credentials, network
// calls, persistence or production activation path. Bind to verified app
// subject AND per-login view; never infer identity from broker account names.
const { randomBytes } = require('node:crypto');
const { UUID, fail } = require('../workspace/contract');
const random = () => randomBytes(32).toString('base64url');
function createBrokerPreview({ now = Date.now, maxEntries = 256 } = {}) {
  const pending = new Map(), connected = new Map();
  function key(context) {
    if (!context || !UUID.test(context.subject || '') ||
        !/^[A-Za-z0-9_-]{43}$/.test(context.viewId || '') ||
        !Number.isFinite(context.expires) || context.expires <= now()) throw fail('authentication_required',401);
    return context.subject + ':' + context.viewId;
  }
  function prune() {
    for (const map of [pending,connected]) for (const [id,item] of map) if (item.expires <= now()) map.delete(id);
  }
  function status(context) {
    const id = key(context); prune();
    return { available:true, synthetic:true, state:connected.has(id)?'connected':'disconnected' };
  }
  return Object.freeze({
    status,
    start(context) {
      const id=key(context); prune();
      if (connected.has(id)) throw fail('conflict',409);
      if (!pending.has(id) && pending.size + connected.size >= maxEntries) throw fail('capacity',409);
      const state=random(), requestToken=random();
      pending.set(id,{state,requestToken,expires:Math.min(context.expires,now()+120000)});
      // The fixture plays the role of the external broker without leaving
      // loopback. No real broker login URL or request token is used.
      return { redirect:'/account/broker-preview/callback?'+new URLSearchParams({state,request_token:requestToken}) };
    },
    complete(context,query) {
      const id=key(context); prune();
      const intent=pending.get(id);
      if (!intent || typeof query.state!=='string' || typeof query.request_token!=='string' ||
          query.state!==intent.state || query.request_token!==intent.requestToken ||
          Object.keys(query).some(k=>!['state','request_token'].includes(k))) throw fail('broker_callback_invalid',400);
      pending.delete(id);
      connected.set(id,{expires:Math.min(context.expires,now()+15*60_000)});
      return status(context);
    },
    holdings(context) {
      const id=key(context); prune();
      if (!connected.has(id)) throw fail('broker_not_connected',409);
      // Fixed examples, never real holdings, no prices or balance claims.
      const alice=context.subject==='11111111-1111-4111-8111-111111111111';
      return { synthetic:true, holdings:alice?[{symbol:'INFY',quantity:'7',avgPrice:'1234.50'}]:[{symbol:'TCS',quantity:'2',avgPrice:'1000'}] };
    },
    disconnect(context) {
      const id=key(context);
      pending.delete(id); connected.delete(id);
      return status(context);
    },
    endSession(context) {
      if (!context) return;
      const id=context.subject+':'+context.viewId;
      pending.delete(id); connected.delete(id);
    },
  });
}
module.exports={createBrokerPreview};
