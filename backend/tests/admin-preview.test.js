'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createAdminPreview}=require('../admin-preview/service');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
test('membership is copied and server-owned, only exact administrator UUID can read',()=>{
  const entries=[{subject:A,label:'Alice demo',role:'admin',secret:'not exposed'},{subject:B,label:'Bob demo',role:'member'}];
  const service=createAdminPreview(entries);
  entries[1].role='admin';
  assert.equal(service.canRead(B),false);
  assert.equal(service.canRead({subject:A,role:'admin'}),false);
  assert.throws(()=>service.read(B),/admin_forbidden/);
  assert.throws(()=>service.read('unknown'),/admin_forbidden/);
  assert.deepEqual(service.read(A).users,[{label:'Alice demo',role:'admin'},{label:'Bob demo',role:'member'}]);
  const copy=service.read(A);copy.users[0].role='member';
  assert.equal(service.canRead(A),true);
});
test('rejects invalid or duplicate fixture membership',()=>{
  const a={subject:A,label:'Alice demo',role:'admin'};
  for(const rows of [[a,a],[{...a,role:'owner'}],[{...a,subject:'x'}],[{...a,label:'<private>'}]])assert.throws(()=>createAdminPreview(rows),/Invalid preview membership/);
});
