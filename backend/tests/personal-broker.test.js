'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createPersonalBroker,configurePersonalBroker,createConsentBroker,configureConsentBroker}=require('../broker-preview/personal');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const ctx=(subject,view='a')=>({subject,viewId:view.repeat(43),expires:1000000});
function fixture(){
  let now=100,exchanges=0;const revoked=[];
  const adapter={loginUrl:state=>'https://kite.zerodha.com/connect/login?state='+state,
    exchange:async()=>{exchanges++;return {brokerUserId:'AB1234',accessToken:'private_token'};},
    holdings:async()=>[{exchange:'NSE',symbol:'INFY',quantity:7,t1Quantity:2,averagePrice:1234.5}],
    revoke:async token=>{revoked.push(token);return true;}};
  const broker=createPersonalBroker({owner:A,brokerUserId:'AB1234',adapter,now:()=>now});
  const q=c=>({state:new URL(broker.start(c).redirect).searchParams.get('state'),action:'login',status:'success',request_token:'fixture'});
  return {broker,adapter,q,revoked,advance:n=>{now+=n;},exchanges:()=>exchanges};
}
test('personal broker defaults off and fails closed without explicit binding',()=>{
  assert.equal(configurePersonalBroker({},null),null);
  assert.throws(()=>configurePersonalBroker({HOSTED_KITE_PERSONAL_ENABLED:'true'},{}),/acknowledgement/);
});
test('only bound owner and login can complete callback and read; no token in result',async()=>{
  const f=fixture(),a=ctx(A),b=ctx(B,'b'),a2=ctx(A,'c'),q=f.q(a);
  assert.equal(f.broker.status(b).available,false);
  assert.throws(()=>f.broker.start(b),/broker_approval_required/);
  await assert.rejects(f.broker.complete(b,q),/broker_approval_required/);
  await assert.rejects(f.broker.complete(a2,q),/broker_callback_invalid/);
  await assert.rejects(f.broker.complete(a,{...q,status:'error'}),/broker_callback_invalid/);
  assert.equal(f.exchanges(),0);
  assert.equal((await f.broker.complete(a,q)).state,'connected');
  await assert.rejects(f.broker.complete(a,q),/broker_callback_invalid/);
  const data=await f.broker.holdings(a);
  assert.equal(data.holdings[0].symbol,'INFY');
  assert.equal(data.connectedAt,100);
  assert.equal(data.expiresAt,a.expires);
  assert.equal(f.broker.status(a).connectedAt,data.connectedAt);
  assert.ok(!JSON.stringify(data).includes('private_token'));
  await assert.rejects(f.broker.holdings(b),/broker_approval_required/);
  await assert.rejects(f.broker.holdings(a2),/broker_not_connected/);
  assert.equal((await f.broker.disconnect(a)).state,'disconnected');
  assert.deepEqual(f.revoked,['private_token']);
});
test('wrong Kite ID and signout during exchange discard rather than bind',async()=>{
  const f=fixture(),a=ctx(A);
  f.adapter.exchange=async()=>({brokerUserId:'OTHER1',accessToken:'wrong'});
  await assert.rejects(f.broker.complete(a,f.q(a)),/broker_callback_invalid/);
  assert.deepEqual(f.revoked,['wrong']);
  let resolve;f.adapter.exchange=()=>new Promise(r=>{resolve=r;});
  const pending=f.broker.complete(a,f.q(a));f.broker.endSession(a);
  resolve({brokerUserId:'AB1234',accessToken:'late'});
  await assert.rejects(pending,/broker_callback_invalid/);
  assert.deepEqual(f.revoked,['wrong','late']);
  assert.equal(f.broker.status(a).state,'disconnected');
});
test('expired callback does not exchange and upstream rejection clears local connection',async()=>{
  const f=fixture(),a=ctx(A),q=f.q(a);
  f.advance(300001);await assert.rejects(f.broker.complete(a,q),/broker_callback_invalid/);
  assert.equal(f.exchanges(),0);
  await f.broker.complete(a,f.q(a));
  f.adapter.holdings=async()=>{throw Object.assign(new Error('private'),{code:'broker_session_rejected'});};
  await assert.rejects(f.broker.holdings(a),/broker_not_connected/);
  assert.equal(f.broker.status(a).state,'disconnected');
});

test('real Kite type=login accepted; unexpected type, duplicate values, unknown keys and invalid state rejected',async()=>{
  const f=fixture(),a=ctx(A),q={...f.q(a),type:'login'};
  await assert.rejects(f.broker.complete(a,{...q,type:'other'}),/broker_callback_invalid_parameters/);
  await assert.rejects(f.broker.complete(a,{...q,type:['login','login']}),/broker_callback_invalid_parameters/);
  await assert.rejects(f.broker.complete(a,{...q,unexpected:'x'}),/broker_callback_invalid_parameters/);
  await assert.rejects(f.broker.complete(a,{...q,state:'wrong'}),/broker_callback_invalid_state/);
  assert.equal(f.exchanges(),0);
  f.advance(150000);
  assert.equal((await f.broker.complete(a,q)).state,'connected');
  assert.equal(f.exchanges(),1);
  await assert.rejects(f.broker.complete(a,q),/broker_callback_invalid_intent/);
});

test('consent binds distinct provider identities without per-user configuration',async()=>{
  const adapter={loginUrl:state=>'https://kite.zerodha.com/connect/login?state='+state,
    exchange:async value=>({brokerUserId:value==='other'?'OTHER2':'AB1234',accessToken:value}),
    holdings:async value=>[{symbol:value==='other'?'TCS':'INFY'}],revoke:async()=>true};
  const broker=createConsentBroker({adapter,now:()=>100});
  const a=ctx(A),b=ctx(B,'b');
  const q=(c,value)=>({state:new URL(broker.start(c).redirect).searchParams.get('state'),action:'login',status:'success',request_token:value});
  assert.equal(broker.status(a).state,'disconnected');
  assert.equal(broker.status(b).available,true);
  await broker.complete(a,q(a,'one'));
  await assert.rejects(broker.complete(b,q(b,'duplicate')),/broker_callback_invalid_owner/);
  await assert.rejects(broker.holdings(b),/broker_not_connected/);
  await broker.complete(b,q(b,'other'));
  assert.deepEqual((await broker.holdings(a)).holdings,[{symbol:'INFY'}]);
  assert.deepEqual((await broker.holdings(b)).holdings,[{symbol:'TCS'}]);
  assert.equal((await broker.disconnect(a)).state,'disconnected');
  assert.equal(broker.status(b).state,'connected');
  assert.equal(configureConsentBroker({},null),null);
  assert.throws(()=>configureConsentBroker({HOSTED_KITE_CONSENT_ENABLED:'true'},{}),/approval/);
  assert.throws(()=>configureConsentBroker({HOSTED_KITE_CONSENT_ENABLED:'true',HOSTED_KITE_MULTI_USER_APPROVAL_ACK:'true',NODE_ENV:'production'},{}),/approval/);
});

test('a delayed holdings response cannot cross logout and fresh consent, or survive expiry',async()=>{
  const f=fixture(),first=ctx(A),next=ctx(A,'b');
  await f.broker.complete(first,f.q(first));
  let finish;
  f.adapter.holdings=()=>new Promise(resolve=>{finish=resolve;});
  const priorRead=f.broker.holdings(first);
  f.broker.endSession(first);
  await f.broker.complete(next,f.q(next));
  finish([{symbol:'OLD'}]);
  await assert.rejects(priorRead,/broker_not_connected/);
  assert.equal(f.broker.status(next).state,'connected');
  const expiredRead=f.broker.holdings(next);
  f.advance(1000000);
  finish([{symbol:'EXPIRED'}]);
  await assert.rejects(expiredRead,/broker_not_connected/);
  assert.equal(f.broker.status({...ctx(A,'c'),expires:2000000}).state,'disconnected');
});

test('changing a member grant hides an existing report even before the next broker read',async()=>{
  let expected='AB1234';
  const {adapter}=fixture();
  const broker=createConsentBroker({adapter,now:()=>100,expectedBrokerUser:()=>expected});
  const user=ctx(A);
  const state=new URL(broker.start(user).redirect).searchParams.get('state');
  await broker.complete(user,{state,action:'login',status:'success',request_token:'fixture'});
  assert.equal(broker.status(user).state,'connected');
  expected='OTHER2';
  assert.equal(broker.status(user).available,false);
  await assert.rejects(broker.holdings(user),/approval_required/);
});

test('activity rejects another login and late results after logout or disconnect',async()=>{
  const f=fixture(),a=ctx(A),a2=ctx(A,'b');
  await f.broker.complete(a,f.q(a));
  f.adapter.activity=async()=>({orders:[{symbol:'INFY'}],positions:[]});
  assert.deepEqual((await f.broker.activity(a)).orders,[{symbol:'INFY'}]);
  await assert.rejects(f.broker.activity(a2),/broker_not_connected/);
  let finish;
  f.adapter.activity=()=>new Promise(resolve=>{finish=resolve;});
  const reading=f.broker.activity(a);
  f.broker.endSession(a);finish({orders:[],positions:[]});
  await assert.rejects(reading,/broker_not_connected/);
  await f.broker.complete(a,f.q(a));
  const pending=f.broker.activity(a);
  let revoke;f.adapter.revoke=()=>new Promise(resolve=>{revoke=resolve;});
  const disconnect=f.broker.disconnect(a);
  finish({orders:[],positions:[]});
  await assert.rejects(pending,/broker_not_connected/);
  revoke(true);await disconnect;
});
