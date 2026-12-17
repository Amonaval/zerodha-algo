'use strict';
const {auditedRequest}=require('../utils/provider-audit');
// Protocol adapter candidate, intentionally NOT imported by either startup.
// No provider approval or real token exchange is assumed. No order methods.
const { createHash } = require('node:crypto');
const { fail } = require('../workspace/contract');
const VALID_TOKEN = /^[A-Za-z0-9_-]{1,256}$/;
function createKiteReadOnlyAdapter({ apiKey, apiSecret, request = fetch }) {
  if (!VALID_TOKEN.test(apiKey || '') || !VALID_TOKEN.test(apiSecret || '')) throw new Error('Invalid Kite application configuration');
  function requireToken(token) {
    if (typeof token!=='string'||!VALID_TOKEN.test(token)) throw fail('broker_invalid_token',400);
    return token;
  }
  async function call(path,{method='GET',token,body}={}) {
    let response;
    try {
      response=await auditedRequest('kite',method+':'+path.split('?')[0].replaceAll('/','-'),()=>request('https://api.kite.trade'+path,{
        method,redirect:'error',signal:AbortSignal.timeout(5000),
        headers:{'X-Kite-Version':'3',...(token?{Authorization:'token '+apiKey+':'+requireToken(token)}:{}),
          ...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{})},
        ...(body?{body:body.toString()}:{}),
      }));
    } catch { throw fail('broker_unavailable',503); }
    if ([401,403].includes(response.status)) throw fail('broker_session_rejected',401);
    if (!response.ok) throw fail('broker_unavailable',503);
    let result;
    try { result=await response.json(); } catch { throw fail('broker_unavailable',503); }
    if (result?.status!=='success') throw fail('broker_unavailable',503);
    return result.data;
  }
  return Object.freeze({
    loginUrl(state) {
      if (!/^[A-Za-z0-9_-]{43}$/.test(state || '')) throw fail('broker_callback_invalid');
      return 'https://kite.zerodha.com/connect/login?'+new URLSearchParams({v:'3',api_key:apiKey,
        redirect_params:new URLSearchParams({state}).toString()});
    },
    async exchange(requestToken) {
      requireToken(requestToken);
      const checksum=createHash('sha256').update(apiKey+requestToken+apiSecret).digest('hex');
      const result=await call('/session/token',{method:'POST',body:new URLSearchParams({api_key:apiKey,request_token:requestToken,checksum})});
      if (typeof result?.access_token!=='string'||!VALID_TOKEN.test(result.access_token) ||
          typeof result.user_id!=='string'||!VALID_TOKEN.test(result.user_id)||
          (result.api_key!==undefined&&result.api_key!==apiKey)) throw fail('broker_unavailable',503);
      // Server-only result: never pass this object to UI or logs.
      return {accessToken:result.access_token,brokerUserId:result.user_id};
    },
    async holdings(token) {
      const result=await call('/portfolio/holdings',{token:requireToken(token)});
      if (!Array.isArray(result)||result.length>5000) throw fail('broker_unavailable',503);
      // Preserve raw position fields for subsequent explicit reconciliation.
      // Do not conflate settled, T1, pledged or used quantities with available shares.
      return result.map(brokerHolding);
    },
    async revoke(token) {
      const data=await call('/session/token?'+new URLSearchParams({api_key:apiKey,access_token:requireToken(token)}),{method:'DELETE'});
      if (data!==true) throw fail('broker_unavailable',503);
      return true;
    },
  });
}
function brokerHolding(row){
  return {
    exchange:typeof row?.exchange==='string'?row.exchange:null,
    symbol:typeof row?.tradingsymbol==='string'?row.tradingsymbol:null,
    quantity:typeof row?.quantity==='number'&&Number.isFinite(row.quantity)?row.quantity:null,
    t1Quantity:typeof row?.t1_quantity==='number'&&Number.isFinite(row.t1_quantity)?row.t1_quantity:null,
    lastPrice:Number.isFinite(row?.last_price)&&row.last_price>0?row.last_price:null,
    averagePrice:typeof row?.average_price==='number'&&Number.isFinite(row.average_price)?row.average_price:null,
    isin:typeof row?.isin==='string'&&/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(row.isin)?row.isin:null,
    instrumentToken:Number.isSafeInteger(row?.instrument_token)&&row.instrument_token>0?row.instrument_token:null,
    usedQuantity:Number.isSafeInteger(row?.used_quantity)?row.used_quantity:null,
    collateralQuantity:Number.isSafeInteger(row?.collateral_quantity)?row.collateral_quantity:null,
    realisedQuantity:Number.isSafeInteger(row?.realised_quantity)?row.realised_quantity:null,
    mtfQuantity:Number.isSafeInteger(row?.mtf?.quantity)?row.mtf.quantity:null,
    discrepancy:typeof row?.discrepancy==='boolean'?row.discrepancy:null,
    product:row?.product==='CNC'?'CNC':null,
  };
}
module.exports={createKiteReadOnlyAdapter,brokerHolding};
