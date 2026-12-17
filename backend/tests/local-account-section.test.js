'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const {createServer,request}=require('node:http');
const {createLocalAccountSection,mountAccountSection}=require('../hosted-auth/local-section');
test('optional account routing leaves the original dashboard usable without provider configuration',async t=>{
  const warnings=[];
  const env={NODE_ENV:'development',EQUITYSAAR_LOCAL_ACCOUNT_SECTION:'true',PORT:'5000',HOSTED_WORKSPACE_ENABLED:'true',HOSTED_KITE_CONSENT_ENABLED:'true',HOSTED_EOD_APPROVED_ACK:'true',HOSTED_KITE_PERSONAL_ENABLED:'true'};
  const section=createLocalAccountSection(env,{warn:m=>warnings.push(m)});
  assert.ok(section);assert.equal(warnings.length,4);
  assert.equal(createLocalAccountSection({...env,NODE_ENV:'production'}),null);
  const app=express();mountAccountSection(app,section);
  app.get('/',(req,res)=>res.json({dashboard:'original'}));
  app.get('/api/today',(req,res)=>res.json({today:'original'}));
  const server=createServer(app);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const call=(path,host='127.0.0.1:3000',method='GET',origin)=>new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port:server.address().port,path,method,headers:{host,...(origin?{origin}:{})}},res=>{
      let body='';res.on('data',c=>body+=c);res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(body)}));
    });req.on('error',reject);req.end();
  });
  assert.deepEqual((await call('/')).body,{dashboard:'original'});
  assert.deepEqual((await call('/api/today')).body,{today:'original'});
  assert.equal((await call('/api/account/config')).body.configured,false);
  assert.equal((await call('/api/account/config','localhost:3000')).body.configured,false);
  assert.equal((await call('/api/account/config','evil.invalid')).status,403);
  assert.equal((await call('/api/account/password','localhost:3000','POST','http://evil.invalid')).status,403);
  assert.equal((await call('/api/account/unknown')).status,404);
});
