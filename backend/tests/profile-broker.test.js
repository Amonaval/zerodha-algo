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
