'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {configureWorkspace}=require('../workspace/config');
const provider={password:true};
const env={HOSTED_WORKSPACE_ENABLED:'true',HOSTED_WORKSPACE_SCHEMA_READY_ACK:'true',HOSTED_AUTH_URL:'https://fixture.supabase.co',HOSTED_AUTH_PUBLISHABLE_KEY:'sb_publishable_fixture'};
test('workspace is off by default and requires provider plus explicit acknowledgement',()=>{
  assert.equal(configureWorkspace({},provider),null);
  assert.throws(()=>configureWorkspace({...env,HOSTED_WORKSPACE_SCHEMA_READY_ACK:'false'},provider),/acknowledgement/);
  assert.throws(()=>configureWorkspace(env,null),/acknowledgement/);
  assert.throws(()=>configureWorkspace({...env,HOSTED_AUTH_PUBLISHABLE_KEY:'sb_secret_fixture'},provider),/configuration/);
  assert.equal(typeof configureWorkspace(env,provider,()=>assert.fail('no startup provider request')).forIdentity,'function');
});
