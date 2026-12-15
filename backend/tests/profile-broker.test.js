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
