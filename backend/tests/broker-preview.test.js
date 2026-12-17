'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {createBrokerPreview}=require('../broker-preview/session');
const {createKiteReadOnlyAdapter}=require('../broker-preview/kite-readonly');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const ctx=(subject,view='a')=>({subject,viewId:view.repeat(43),expires:1000000});
const query=redirect=>Object.fromEntries(new URL(redirect,'http://127.0.0.1').searchParams);
test('synthetic broker callback is owner/login bound, one use, expiring, disconnectable',()=>{
  let now=100;const p=createBrokerPreview({now:()=>now});
  const a=ctx(A),b=ctx(B,'b'),a2=ctx(A,'c');
  const q=query(p.start(a).redirect);
  assert.throws(()=>p.complete(b,q),/broker_callback_invalid/);
  assert.throws(()=>p.complete(a2,q),/broker_callback_invalid/);
  assert.throws(()=>p.complete(a,{...q,state:'invalid'}),/broker_callback_invalid/);
  assert.equal(p.complete(a,q).state,'connected');
  assert.throws(()=>p.complete(a,q),/broker_callback_invalid/);
  assert.equal(p.holdings(a).holdings[0].symbol,'INFY');
  assert.throws(()=>p.holdings(b),/broker_not_connected/);
  assert.equal(p.status(a2).state,'disconnected');
  assert.equal(p.disconnect(a).state,'disconnected');
  const qb=query(p.start(b).redirect);
  p.complete(b,qb);assert.equal(p.holdings(b).holdings[0].symbol,'TCS');
  p.endSession(b);assert.throws(()=>p.holdings(b),/broker_not_connected/);
  const exp=query(p.start(a).redirect);now+=120001;
  assert.throws(()=>p.complete(a,exp),/broker_callback_invalid/);
});
test('Kite protocol candidate only allows login, token exchange, holdings and revoke with fake network',async()=>{
  const calls=[];
  const adapter=createKiteReadOnlyAdapter({apiKey:'fixture_key',apiSecret:'fixture_secret',request:async(url,options)=>{
    calls.push({url:new URL(url),options});
    const data=options.method==='POST'?{access_token:'fixture_access',user_id:'AB1234',api_key:'fixture_key',email:'private@example.invalid'}:
      options.method==='DELETE'?true:[{exchange:'NSE',tradingsymbol:'INFY',quantity:7,t1_quantity:2,average_price:1234.5,last_price:1200,isin:'INE009A01021',instrument_token:408065,used_quantity:0,collateral_quantity:0,realised_quantity:7,mtf:{quantity:0},discrepancy:false,product:'CNC',private:'hidden'}];
    return new Response(JSON.stringify({status:'success',data}));
  }});
  const state='a'.repeat(43),login=new URL(adapter.loginUrl(state));
  assert.equal(login.origin,'https://kite.zerodha.com');
  assert.equal(new URLSearchParams(login.searchParams.get('redirect_params')).get('state'),state);
  assert.deepEqual(await adapter.exchange('fixture_request'),{accessToken:'fixture_access',brokerUserId:'AB1234'});
  const body=new URLSearchParams(calls[0].options.body);
  assert.equal(body.get('checksum'),createHash('sha256').update('fixture_keyfixture_requestfixture_secret').digest('hex'));
  assert.deepEqual(await adapter.holdings('fixture_access'),[{exchange:'NSE',symbol:'INFY',quantity:7,t1Quantity:2,averagePrice:1234.5,lastPrice:1200,isin:'INE009A01021',instrumentToken:408065,usedQuantity:0,collateralQuantity:0,realisedQuantity:7,mtfQuantity:0,discrepancy:false,product:'CNC'}]);
  assert.equal(await adapter.revoke('fixture_access'),true);
  assert.deepEqual(calls.map(x=>[x.options.method,x.url.pathname]),[['POST','/session/token'],['GET','/portfolio/holdings'],['DELETE','/session/token']]);
  assert.equal(calls[1].options.headers.Authorization,'token fixture_key:fixture_access');
  assert.ok(calls.every(x=>x.url.origin==='https://api.kite.trade'&&x.options.redirect==='error'));
  assert.equal(adapter.placeOrder,undefined);
  const bad=createKiteReadOnlyAdapter({apiKey:'fixture_key',apiSecret:'fixture_secret',request:async()=>new Response('private error',{status:403})});
  await assert.rejects(bad.holdings('fixture_access'),/broker_session_rejected/);
});

test('activity is sanitized and limited to two read-only endpoints',async()=>{
  const calls=[];
  const adapter=createKiteReadOnlyAdapter({apiKey:'fixture_key',apiSecret:'fixture_secret',request:async(url,options)=>{
    const path=new URL(url).pathname;calls.push([options.method,path]);
    const data=path==='/orders'?[{tradingsymbol:'INFY',quantity:3,filled_quantity:2,order_id:'private',status_message:'private'}]:
      {net:[{tradingsymbol:'TCS',quantity:-1,pnl:1,private:'hidden'}],day:[{tradingsymbol:'NOT_NET'}]};
    return new Response(JSON.stringify({status:'success',data}));
  }});
  const report=await adapter.activity('fixture_access');
  assert.deepEqual(calls,[['GET','/orders'],['GET','/portfolio/positions']]);
  assert.equal(report.orders[0].filledQuantity,2);
  assert.equal(report.positions[0].quantity,-1);
  assert.equal(report.positions.length,1);
  assert.ok(!JSON.stringify(report).includes('private'));
  for(const name of ['placeOrder','modifyOrder','cancelOrder','exitPosition','bracketOrder','executeStrategy'])assert.equal(adapter[name],undefined);
});
