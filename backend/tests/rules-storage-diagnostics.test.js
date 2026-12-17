'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {rulesRepository}=require('../workspace/rules-repository');
function fixture(code,status=404){
  return rulesRepository({url:'https://fixture.supabase.co',key:'fixture',subject:'11111111-1111-4111-8111-111111111111',token:'fixture',
    request:async()=>new Response(JSON.stringify({code,message:'private detail'}),{status})});
}
test('missing rules relation is distinguished without exposing provider details',async()=>{
  for(const code of ['PGRST205','42P01'])await assert.rejects(fixture(code).readRules(),e=>e.code==='rules_storage_not_configured'&&!e.message.includes('private detail'));
  await assert.rejects(fixture('OTHER',503).readRules(),e=>e.code==='storage_unavailable');
  await assert.rejects(fixture('42501',403).readRules(),e=>e.code==='authentication_required');
});
