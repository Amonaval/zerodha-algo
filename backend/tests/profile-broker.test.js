const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('crypto');
const {seal,unseal,expiry,start,consume}=require('../services/profile-broker.service');
test('encrypted sessions are bound to profile and key',()=>{
  const key=crypto.randomBytes(32), box=seal('one',{token:'secret'},key);
  assert.equal(unseal('one',box,key).token,'secret');
  assert.throws(()=>unseal('two',box,key));
  assert.throws(()=>unseal('one',box,crypto.randomBytes(32)));
});
test('callback state is cookie-bound and single use',()=>{
 const f=start('one','test',{apiKey:'example'});
 assert.equal(consume(f.state,'wrong'),null);
 assert.equal(consume(f.state,f.state).profile,'one');
 assert.equal(consume(f.state,f.state),null);
});
test('expiry is next day 06:00 IST',()=>{
 assert.equal(new Date(expiry(Date.parse('2026-12-15T10:00:00Z'))).toISOString(),'2026-12-16T00:30:00.000Z');
});

test('configuration reports missing fields without exposing values',()=>{
 const {configurationIssues}=require('../services/profile-broker.service');
 const issues=configurationIssues({ENABLE_PROFILE_BROKER:'true',PROFILE_KITE_API_KEY:'example-secret-value',NODE_ENV:'development',PUBLIC_APP_ORIGIN:'http://localhost:3000',OWNER_PROFILE:'amol'});
 assert.ok(issues.some(s=>s.includes('PROFILE_KITE_API_SECRET')));
 assert.ok(issues.some(s=>s.includes('BROKER_SESSION_KEY')));
 assert.ok(!issues.join(' ').includes('example-secret-value'));
 assert.deepEqual(configurationIssues({ENABLE_PROFILE_BROKER:'true',PROFILE_KITE_API_KEY:'key',PROFILE_KITE_API_SECRET:'secret',BROKER_SESSION_KEY:'a'.repeat(64),NODE_ENV:'development',PUBLIC_APP_ORIGIN:'http://localhost:3000',OWNER_PROFILE:'amol'}),[]);
});

const broker=require('../services/profile-broker.service');
const cfg={apiKey:'fixture',secret:'fixture',key:crypto.randomBytes(32)};
function fakeSession(t){
  const sdk=require('kiteconnect').KiteConnect.prototype;
  t.mock.method(sdk,'generateSession',async token=>({access_token:token,user_id:'AB1234'}));
  t.mock.method(sdk,'invalidateAccessToken',async()=>true);
  t.after(()=>broker.endSession('fixture'));
}

test('a profile session replaced during a holdings read cannot return private rows',async t=>{
  fakeSession(t);
  await broker.exchange('fixture','first',cfg);
  t.mock.method(global,'fetch',async()=>{
    await broker.exchange('fixture','replacement',cfg);
    return Response.json({status:'success',data:[{exchange:'BSE',tradingsymbol:'CEINSYS',quantity:3}]});
  });
  await assert.rejects(broker.holdings('fixture',cfg),/privilege revoked/);
});

test('sign-out cancels pending callbacks and delayed exchanges without writing broker files',async t=>{
  fakeSession(t);
  const fs=require('node:fs');
  const writes=t.mock.method(fs,'writeFileSync',()=>{throw Error('Disk write');});
  await broker.exchange('fixture','first',cfg);
  assert.equal(broker.status('fixture',cfg).state,'saved');
  const flow=start('fixture','local',cfg);
  const late=broker.exchange('fixture','late',cfg);
  broker.endSession('fixture');
  await assert.rejects(late);
  assert.equal(consume(flow.state,flow.state),null);
  assert.equal(broker.status('fixture',cfg).state,'disconnected');
  assert.equal(writes.mock.callCount(),0);
});

test('provider rejection drops only the rejected session',async t=>{
  fakeSession(t);
  await broker.exchange('fixture','first',cfg);
  t.mock.method(global,'fetch',async()=>new Response(null,{status:403}));
  await assert.rejects(broker.holdings('fixture',cfg),/broker_session_rejected/);
  assert.equal(broker.status('fixture',cfg).state,'disconnected');
});
