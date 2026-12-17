'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const {createServer,request}=require('node:http');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createLocalAccountSection,mountAccountSection}=require('../hosted-auth/local-section');
const {DailyAcquisition}=require('../services/daily-acquisition');
const {expectedClose,previousSession}=require('../utils/today-coverage');
const provider=require('../services/free-market-data.service');
const snapshot=require('../services/snapshot.service');
const config=require('../config/kite.config');

test('cold authorized personal research uses real-mode provider response, caches evidence and never publishes private symbol requests',async t=>{
  const previousMode=config.getDemoModeOverride();
  config.setDemoModeOverride(false);
  const originalEnv=process.env;
  process.env={...originalEnv,NODE_ENV:'development',EQUITYSAAR_LOCAL_ACCOUNT_SECTION:'true',PORT:'5000',LOCAL_DAILY_PERSONAL_ACK:'true'};
  delete process.env.SHARED_DAILY_APPROVED_ACK;
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'equitysaar-cold-research-'));
  const originalStock=provider.stockAcquisition,originalIndex=provider.indexAcquisition;
  const session=expectedClose(),stamp=Date.parse(session+'T11:00:00Z');
  provider.stockAcquisition=new DailyAcquisition({directory:path.join(dir,'stocks'),now:()=>stamp});
  provider.indexAcquisition=new DailyAcquisition({directory:path.join(dir,'indices'),now:()=>stamp});
  t.after(()=>{
    config.setDemoModeOverride(previousMode);
    process.env=originalEnv;
    provider.stockAcquisition=originalStock;provider.indexAcquisition=originalIndex;
    fs.rmSync(dir,{recursive:true,force:true});
  });
  t.mock.method(snapshot,'getPublished',()=>null);
  let date=session;
  const dates=[];
  for(let i=0;i<70;i++){dates.unshift(date);date=previousSession(date);}
  const calls=[];
  t.mock.method(require('axios'),'get',async url=>{
    const symbol=decodeURIComponent(new URL(url).pathname.split('/').at(-1));
    calls.push(symbol);
    if(!symbol.endsWith('.NS'))return {data:{chart:{result:[{meta:{
      regularMarketPrice:120,previousClose:100,regularMarketTime:Date.parse(session+'T10:00:00Z')/1000
    }}]}}};
    assert.ok(['INFY.NS','TCS.NS','CMSINFO.NS'].includes(symbol));
    const history=symbol==='TCS.NS'?dates.slice(-2):dates;
    const close=history.map((_,i)=>100+i);
    return {data:{chart:{result:[{meta:{symbol,currency:'INR'},
      timestamp:history.map(d=>Date.parse(d+'T10:00:00Z')/1000),
      indicators:{quote:[{open:close.map(v=>v-1),high:close.map(v=>v+2),low:close.map(v=>v-2),close,volume:close.map(v=>v*100)}]}
    }]}}};
  });
  const section=createLocalAccountSection({NODE_ENV:'development',EQUITYSAAR_LOCAL_ACCOUNT_SECTION:'true',PORT:'5000',LOCAL_DAILY_PERSONAL_ACK:'true'},{warn(){}});
  const app=express();mountAccountSection(app,section);
  const server=createServer(app);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const call=(url,host='127.0.0.1:3000',headers={})=>new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port:server.address().port,path:url,headers:{host,...headers}},res=>{
      let body='';res.on('data',c=>body+=c);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:JSON.parse(body)}));
    });req.on('error',reject);req.end();
  });
  const generic=await call('/api/account/observations');
  assert.equal(generic.body,null);
  assert.equal(generic.headers['x-equitysaar-symbol-research'],'personal');
  const headers={'x-equitysaar-research':'daily'};
  const infy='/api/account/observations/symbols?symbols=INFY';
  assert.equal((await call(infy,'evil.invalid',headers)).status,403);
  assert.equal((await call(infy)).status,403);
  assert.equal((await call(infy,'127.0.0.1:3000',{...headers,origin:'https://evil.invalid'})).status,403);
  assert.equal(calls.length,0);
  const first=await call(infy,'127.0.0.1:3000',headers);
  assert.equal(first.status,200);
  assert.equal(first.body.synthetic,false);
  assert.equal(first.body.entitlement,'operator-local');
  assert.deepEqual(first.body.stocks.map(row=>row.symbol),['INFY']);
  const row=first.body.stocks[0];
  assert.equal(row.close,'169');
  assert.equal(row.comparable,false);
  assert.equal(row.evidence.priceHistory.length,61);
  assert.ok(Number.isFinite(row.evidence.technicals.rsi));
  assert.ok(row.evidence.summary);
  assert.ok(first.body.brief);
  const repeat=await call(infy,'127.0.0.1:3000',headers);
  assert.deepEqual(repeat.body.stocks,first.body.stocks);
  assert.equal(calls.filter(symbol=>symbol==='INFY.NS').length,1);
  const cms=await call('/api/account/observations/symbols?symbols=CMSINFO','127.0.0.1:3000',headers);
  assert.equal(cms.body.stocks[0].symbol,'CMSINFO');
  assert.equal(cms.body.stocks[0].evidence.priceHistory.length,61);
  assert.equal(calls.filter(symbol=>symbol==='CMSINFO.NS').length,1);
  const other=await call('/api/account/observations/symbols?symbols=TCS','127.0.0.1:3000',headers);
  assert.equal(other.status,200);
  assert.deepEqual(other.body.stocks.map(row=>row.symbol),['TCS']);
  const limited=other.body.stocks[0];
  assert.equal(limited.close,'101');
  assert.equal(limited.previousClose,null);
  assert.equal(limited.comparable,false);
  assert.equal(limited.observedPreviousClose,'100');
  assert.equal(limited.evidence.priceHistory.length,2);
  assert.equal(limited.evidence.technicals,undefined);
  assert.equal(other.body.rankings,undefined);
  assert.equal(calls.filter(symbol=>symbol==='TCS.NS').length,1);
  assert.equal((await call('/api/account/observations')).body,null);
});
