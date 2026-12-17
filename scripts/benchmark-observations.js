'use strict';
// Loopback only. Measure the shared JSON route used by Today, including body transfer.
process.env.DEMO_MODE='true';
const express=require('express');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const {mountAccountSection}=require('../backend/hosted-auth/local-section');
const mock=require('../backend/services/mock.service');
const original=mock.getHistoricalOHLCV;
let calls=0;
mock.getHistoricalOHLCV=function(...args){calls++;return original.apply(this,args);};
require('axios').get=()=>{throw Error('Offline benchmark');};
require('../backend/config/kite.config').setDemoModeOverride(true);

// Exercise the upper bound separately using an approved-file-shaped fixture.
function fixture(){
  const {previousSession}=require('../backend/utils/today-coverage');
  const {validateSnapshot}=require('../backend/market-preview/service');
  const session='2026-12-15',dates=[session];
  while(dates.length<61)dates.unshift(previousSession(dates[0]));
  let seed=42;
  const stocks=Array.from({length:500},(_,i)=>{
    const symbol='FIX'+i;
    let price=100+i*3;
    const adjustedHistory=dates.map(date=>{
      seed=seed*16807%2147483647;
      price*=0.98+0.04*seed/2147483647;
      return {date,close:price.toFixed(2)};
    });
    return {symbol,close:adjustedHistory.at(-1).close,previousClose:adjustedHistory.at(-2).close,
      comparable:true,adjustmentsVerified:true,adjustedHistory};
  });
  const raw={source:'Synthetic stress fixture',synthetic:true,session,expectedSession:session,
    previousSession:dates.at(-2),stocks,indices:[]};
  return {locals:{sharedMarket:{universe:async()=>{
    calls++;
    return validateSnapshot(raw,{synthetic:true,now:Date.parse(session+'T12:00Z')});
  }}}};
}
async function measure(){
  const app=express();
  mountAccountSection(app,process.argv.includes('--500')?fixture():null);
  const server=app.listen(0,'127.0.0.1');
  try {
    await once(server,'listening');
    const url='http://127.0.0.1:'+server.address().port+'/api/account/observations';
    const before=process.memoryUsage().rss;
    async function request(){
      const start=performance.now();
      const response=await fetch(url);
      const bytes=await response.arrayBuffer();
      const ms=performance.now()-start;
      assert.equal(response.status,200);
      return {ms,bytes,wireBytes:Number(response.headers.get('content-length'))};
    }
    const cold=await request();
    const data=JSON.parse(Buffer.from(cold.bytes));
    assert.equal(data.synthetic,true);
    assert.equal(data.coverage.covered,data.coverage.total);
    const coldCalls=calls;
    const times=[];
    for(let batch=0;batch<10;batch++){
      const results=await Promise.all(Array.from({length:10},request));
      for(const result of results){
        assert.equal(result.bytes.byteLength,cold.bytes.byteLength);
        times.push(result.ms);
      }
    }
    times.sort((a,b)=>a-b);
    console.log({symbols:data.stocks.length,coldMs:cold.ms,p95Ms:times[94],warmRequests:times.length,
      concurrency:10,wireBytes:cold.wireBytes,bytes:cold.bytes.byteLength,coldCalls,warmCalls:calls-coldCalls,
      rssDeltaMiB:(process.memoryUsage().rss-before)/1048576});
    assert.equal(calls,coldCalls);
  } finally {server.close();}
}
measure().catch(error=>{console.error(error);process.exitCode=1;});
