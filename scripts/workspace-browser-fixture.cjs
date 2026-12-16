'use strict';
// Demo only, no real data or network providers. Restart clears synthetic data.
const { createHostedAuthApp } = require('../backend/hosted-auth/app');
const { createWorkspaceFixture } = require('../backend/tests/fixtures/workspace-fixture');
const { provider, repository } = createWorkspaceFixture();
const { createBrokerPreview } = require('../backend/broker-preview/session');
const {createAdminFixture}=require('../backend/tests/fixtures/admin-fixture');
const {createMarketFixture}=require('../backend/tests/fixtures/market-fixture');
const canonical=process.argv.includes('--canonical');
const port=canonical?5000:5191;
const origin='http://127.0.0.1:'+port;
const devOrigin=canonical?'http://127.0.0.1:3000':null;
if(!canonical){
  createHostedAuthApp({origin,provider,workspaceRepository:repository,brokerPreview:createBrokerPreview(),adminPreview:createAdminFixture(),marketPreview:createMarketFixture()}).listen(port,'127.0.0.1',()=>console.info('Synthetic workspace fixture: '+origin+'/account (data resets on restart)'));
}else{
  process.env.DEMO_MODE='true';
  require('../backend/config/kite.config').setDemoModeOverride(true);
  // Combine two offline fixtures using the real account-section dispatcher.
  // Test-only fixed loopback destination; never use this proxy in production.
  const express=require('express');
  const http=require('node:http');
  const {mountAccountSection}=require('../backend/hosted-auth/local-section');
  const app=express();
  let recoveryEmail=null;
  const passwords=new Map();
  const registrationProvider={...provider,registration:true,email:true,recovery:true,
    signInPassword:async(email,password)=>password===(passwords.get(email)||'fixture-password')?provider.signInPassword(email,'fixture-password'):{error:{status:401}},
    recover:async email=>{recoveryEmail=email;return {data:{}};},
    exchange:async code=>code==='fixture-recovery-code'?provider.signInPassword(recoveryEmail,'fixture-password'):{error:{status:400}},
    updatePassword:async(token,password)=>{const user=await provider.getUser(token);if(user.error)return user;passwords.set(user.data.user.email,password);return {data:{}};},
    revokeAll:async()=>({data:null}),
    sendEmail:async()=>({data:{}}),verifyEmail:async(email,code)=>code==='123456'?provider.signInPassword(email,'fixture-password'):{error:{status:400}}};
  mountAccountSection(app,createHostedAuthApp({origin,devOrigin,section:true,shareMarket:true,guestBrokerDemo:true,provider:registrationProvider,workspaceRepository:repository,brokerPreview:createBrokerPreview(),marketPreview:createMarketFixture()}));
  app.use((req,res)=>{
    const headers={...req.headers,host:'127.0.0.1:5192'};
    delete headers.cookie;delete headers['x-workspace-session'];
    if(headers.origin)headers.origin='http://127.0.0.1:5192';
    const upstream=http.request({hostname:'127.0.0.1',port:5192,path:req.originalUrl,method:req.method,headers},r=>{
      res.writeHead(r.statusCode,r.headers);r.pipe(res);
    });
    upstream.on('error',()=>res.status(503).json({code:'fixture_unavailable'}));req.pipe(upstream);
  });
  app.listen(port,'127.0.0.1',()=>console.info('Combined offline fixture: '+devOrigin+'/'));
}
