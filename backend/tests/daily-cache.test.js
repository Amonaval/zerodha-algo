'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { DailyCache } = require('../services/daily-cache');
const key = {symbol:'INFY',session:'2026-12-15',demo:false};
function sharedFixture(t){
  const previous=process.env;
  process.env={...previous,SHARED_DAILY_APPROVED_ACK:'true'};
  t.after(()=>{process.env=previous;});
  require('../config/kite.config').setDemoModeOverride(false);
}
function isolatedAcquisition(t,provider,field){
  const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'equitysaar-provider-'));
  const original=provider[field];
  provider[field]=new (require('../services/daily-acquisition').DailyAcquisition)({directory,now:()=>Date.parse(require('../utils/today-coverage').expectedClose()+'T11:00:00Z')});
  t.after(()=>{provider[field]=original;fs.rmSync(directory,{recursive:true,force:true});});
}
test('overlapping symbol sets coalesce, fresh reads are isolated and cost zero calls', async () => {
  const cache = new DailyCache();
  let calls = 0;
  const load = async () => { calls++; return [{close:100}]; };
  const read = symbol => cache.read({...key,symbol},load);
  const [a,b] = await Promise.all([read('INFY'),read('INFY'),read('TCS')]);
  a.pop();
  assert.equal(b.length,1);
  assert.deepEqual(await read('INFY'),[{close:100}]);
  assert.equal(calls,2);
});
test('session, dataset and mode are independent, restricted observations rejected', async () => {
  const cache = new DailyCache();
  let calls = 0;
  for(const options of [{},{demo:true},{session:'2026-12-16'},{dataset:'evidence'}])
    await cache.read({...key,...options},async()=>++calls);
  await assert.rejects(cache.read({...key,source:'kite'},async()=>++calls));
  assert.equal(calls,4);
});
test('failed refresh backs off, retains labelled last good and recovers', async () => {
  let time=0,calls=0;
  const cache=new DailyCache({now:()=>time,ttl:10,backoff:20});
  const load=async()=>{ if(++calls===2) throw Error('unavailable'); return calls; };
  await cache.read(key,load);
  time=11;
  for(let i=0;i<2;i++)await assert.rejects(cache.read(key,load),e=>e.stale===true&&e.lastGood===1);
  assert.equal(calls,2);
  time=32;
  assert.equal(await cache.read(key,load),3);
});
test('universe and provider request budgets fail closed',async()=>{
  const cache=new DailyCache({limit:2, budget:1});
  const load=async()=>1;
  await cache.read(key,load);
  await assert.rejects(cache.read({...key,symbol:'TCS'},load),/budget/);
  await assert.rejects(cache.read({...key,symbol:'SBIN'},load),/universe/);
  await assert.rejects(cache.read({...key,symbol:'../private'},load));
});

test('overlapping provider and snapshot calls reuse the same daily observations',async t=>{
  sharedFixture(t);
  const provider=require('../services/free-market-data.service');
  const snapshot=require('../services/snapshot.service');
  const mock=require('../services/mock.service');
  const calls=[];
  isolatedAcquisition(t,provider,'stockAcquisition');
  t.mock.method(provider,'_loadCandles',async symbol=>{
    calls.push(symbol);
    return mock.getHistoricalOHLCV(symbol,180);
  });
  const [entry,rows,other]=await Promise.all([
    snapshot._fetchEntry('INFY',false),provider.getDailyCandles('INFY'),snapshot._fetchEntry('TCS',false)
  ]);
  assert.equal(entry.symbol,'INFY');
  assert.equal(other.symbol,'TCS');
  rows.pop();
  assert.deepEqual(await snapshot._fetchEntry('INFY',false),entry);
  assert.deepEqual(calls.sort(),['INFY','TCS']);
  assert.equal(entry.returnHistory,undefined);
});
test('shared observations are independent of private requests, fail closed across modes and skip missing inputs',async()=>{
  const {createObservations}=require('../services/observations');
  const fixture=require('./fixtures/market-fixture').createMarketFixture();
  let reads=0,demo=true;
  const read=createObservations({universe:async()=>{reads++;return fixture.universe();}},()=>demo);
  const [a,b]=await Promise.all([read({notes:'private A'}),read({token:'secret B'})]);
  assert.deepEqual(a,b);
  assert.equal(JSON.stringify(a).match(/private A|secret B/),null);
  assert.equal(a.groups.IT.stockCount,3);
  assert.equal(a.scans.find(x=>x.id==='vwap_reclaim').evaluated,0);
  assert.deepEqual(a.scans.find(x=>x.id==='volume_breakout').matches,['INFY']);
  await read();
  assert.equal(reads,1);
  demo=false;
  assert.equal(await read(),null);
});
test('synthetic rankings, sector breadth and dated evidence use one universe with no upstream access',async t=>{
  const config=require('../config/kite.config');
  t.mock.method(require('axios'),'get',async()=>{throw Error('provider forbidden');});
  config.setDemoModeOverride(true);
  const read=require('../services/observations').createObservations();
  const data=await read();
  assert.equal(data.coverage.covered,data.coverage.total);
  assert.equal(data.brief.breadth.total,Object.keys(data.groups).length);
  assert.ok(data.rankings.opportunities.length>0);
  for(const row of data.stocks){
    assert.ok(row.evidence.summary);
    assert.equal(row.evidence.returnHistory.at(-1).session,data.session);
  }
  assert.equal(require('axios').get.mock.callCount(),0);
});
test('index calls coalesce with bounded concurrency, missing comparisons are never flat returns',async t=>{
  sharedFixture(t);
  const axios=require('axios');
  let active=0,peak=0;
  const get=t.mock.method(axios,'get',async url=>{
    peak=Math.max(peak,++active);
    await new Promise(resolve=>setImmediate(resolve));
    active--;
    const meta={regularMarketPrice:120,regularMarketTime:Date.now()/1000};
    if(!url.includes('NSEBANK'))meta.previousClose=100;
    return {data:{chart:{result:[{meta}]}}};
  });
  const provider=require('../services/free-market-data.service');
  isolatedAcquisition(t,provider,'indexAcquisition');
  const [first,second]=await Promise.all([provider.getMarketData(),provider.getMarketData()]);
  assert.deepEqual(first,second);
  assert.equal(first.nifty.changePct,20);
  assert.equal(first.bankNifty,undefined);
  assert.equal(first.coverage.total,first.coverage.covered+1);
  await provider.getMarketData();
  assert.ok(peak<=4);
  assert.equal(get.mock.callCount(),first.coverage.total);
});
test('ticker verifies operator entitlement, filters delivery and releases shared subscriptions',async t=>{
  const {authorizeTicker}=require('../middleware/transport');
  const profile=require('../middleware/profile-auth');
  process.env.OWNER_PROFILE='owner';
  t.mock.method(profile,'verify',(name,token)=>name==='owner'&&token==='test');
  const config=require('../config/kite.config');
  config.setDemoModeOverride(true);
  const allowed=(profile,token,cookie='')=>authorizeTicker({handshake:{auth:{profile,token}},request:{headers:{cookie}}},error=>error);
  assert.ok(allowed('guest','test'));
  assert.ok(allowed('owner','wrong'));
  assert.ok(allowed('owner','test','es_account_session=stale'));
  let denied;
  authorizeTicker({handshake:{auth:{profile:'owner',token:'test'}},request:{headers:{}}},e=>{denied=!!e;});
  assert.equal(denied,false);
  const Ticker=require('../services/ticker.service');
  const seen=[],calls=[];
  const ticker=new Ticker({to:id=>({emit:(event,tick)=>seen.push([id,event,tick.instrument_token])})});
  ticker.updateStockData=async()=>{};
  ticker.isConnectedFlag=true;
  ticker.ticker={subscribe:tokens=>calls.push(tokens),setMode(){},unsubscribe(){},disconnect(){}};
  ticker.addSubscription('a',[1]);
  ticker.addSubscription('b',[1,2]);
  assert.deepEqual(calls,[[1],[2]]);
  await ticker.handleTicks([{instrument_token:2}]);
  assert.deepEqual(seen,[['b','tick:data',2],['b','tick:update',2]]);
  ticker.removeClient('b');
  assert.deepEqual(ticker.getSubscribedTokens(),[1]);
  ticker.updateStockData=async()=>ticker.disconnect();
  await ticker.handleTicks([{instrument_token:1}]);
  assert.equal(seen.length,2);
  assert.deepEqual(ticker.getSubscribedTokens(),[]);
});

test('500 stocks rotate through a 60/minute budget despite persistent failures and expiry',async()=>{
 let time=1,active=0,peak=0;
 const cache=new DailyCache({now:()=>time,limit:999});
 const symbols=Array.from({length:500},(_,i)=>'S'+i);
 const seen=new Set();
 for(let round=0;round<9;round++){
   const results=await Promise.allSettled(cache.refreshOrder(symbols,false).map(symbol=>cache.read({...key,symbol},async()=>{
     peak=Math.max(peak,++active);
     seen.add(symbol);
     await new Promise(resolve=>setImmediate(resolve));
     active--;
     if(Number(symbol.slice(1))<60)throw Error('offline');
     return 1;
   })));
   assert.equal(results.filter(r=>r.reason?.deferred).length,440);
   time+=360000;
 }
 assert.equal(seen.size,500);
 assert.ok(peak<=4);
 await assert.rejects(cache.read({...key,symbol:'EXTRA'},async()=>1),/universe/);
});

test('failed and delayed instruments cannot poison a healthy mark or supply a raw percentage',()=>{
 const {dailyBundle}=require('../services/observations');
 const {expectedClose}=require('../utils/today-coverage');
 const row={symbol:'INFY',price:120,candleDate:expectedClose(),previousClose:100,prevCandleDate:'2026-01-01'};
 const result=dailyBundle([row,{...row,symbol:'TCS',failed:true},{...row,symbol:'ABB',candleDate:'2020-01-01'}],false);
 assert.equal(result.stale,false);
 assert.deepEqual(result.stocks.map(s=>s.symbol),['INFY']);
 assert.equal(result.stocks[0].previousClose,null);
 assert.equal(result.coverage.failed,1);
 assert.equal(result.coverage.delayed,1);
});

test('provider response must match instrument, currency, daily timestamps and OHLC range',async t=>{
  sharedFixture(t);
 const provider=require('../services/free-market-data.service');
 const quote={open:[100],high:[105],low:[98],close:[102],volume:[400]};
 const row={meta:{symbol:'INFY.NS',currency:'INR'},timestamp:[1700000000],indicators:{quote:[quote]}};
 t.mock.method(require('axios'),'get',async()=>({data:{chart:{result:[row]}}}));
 assert.equal((await provider._loadCandles('INFY'))[0].close,102);
 await assert.rejects(provider._loadCandles('TCS'));
 row.meta.currency='USD';
 await assert.rejects(provider._loadCandles('INFY'));
 row.meta.currency='INR';
 quote.low[0]=101;
 await assert.rejects(provider._loadCandles('INFY'));
 quote.low[0]=98;
 row.timestamp.push(1700000001);
 for(const series of Object.values(quote))series.push(series[0]);
 await assert.rejects(provider._loadCandles('INFY'));
});

test('scheduled continuation needs both approvals and releases the write queue between windows',async t=>{
 const snapshot=require('../services/snapshot.service');
 const config=require('../config/kite.config');
 config.setDemoModeOverride(false);
 const old={...process.env};
 t.after(()=>{
   for(const key of ['SHARED_DAILY_APPROVED_ACK','SHARED_DAILY_BUDGET_ACK']){
     if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key];
   }
 });
 process.env.SHARED_DAILY_APPROVED_ACK='true';
 delete process.env.SHARED_DAILY_BUDGET_ACK;
 const batches=[];
 t.mock.method(snapshot,'_refresh',async(_symbols,_demo,_mode,resume)=>{
   batches.push(resume?[...resume]:[]);
   return {deferred:resume?[]:['INFY']};
 });
 const wait=async ms=>{
   assert.equal(ms,61000);
   await snapshot._queue.run('live',async()=>batches.push('other writer'));
 };
 await snapshot.refreshScheduled(wait);
 assert.deepEqual(batches,[[]]);
 process.env.SHARED_DAILY_BUDGET_ACK='true';
 await snapshot.refreshScheduled(wait);
 assert.deepEqual(batches,[[],[],'other writer',['INFY']]);
 await assert.rejects(snapshot.refreshScheduled(async()=>config.setDemoModeOverride(true)),/mode changed/i);
});

test('denied daily reads, profile saves and background jobs never acquire provider data',async t=>{
 const provider=require('../services/free-market-data.service');
 const snapshot=require('../services/snapshot.service');
 const config=require('../config/kite.config');
 config.setDemoModeOverride(false);
 const env=process.env;
 process.env={...env};
 t.after(()=>{process.env=env;});
 delete process.env.SHARED_DAILY_APPROVED_ACK;
 delete process.env.LOCAL_DAILY_PERSONAL_ACK;
 delete process.env.ENABLE_BROKER_VIX;
 delete process.env.ENABLE_BROKER_HEATMAP;
 const calls=t.mock.method(require('axios'),'get',async()=>{throw Error('unexpected provider');});
 const stocks=t.mock.method(provider.stockAcquisition,'read',async()=>{throw Error('unexpected stock');});
 const indices=t.mock.method(provider.indexAcquisition,'read',async()=>{throw Error('unexpected index');});
 const refresh=t.mock.method(snapshot,'_refresh',async()=>({}));
 await assert.rejects(provider.getDailyCandles('INFY'));
 await assert.rejects(provider.getMarketData());
 await snapshot.ensureSymbol('INFY');
 await snapshot.refreshScheduled();
 await require('../services/heatmap.service').update();
 await require('../services/vix.service').updateVIX();
 process.env.SHARED_DAILY_APPROVED_ACK='true';
 await assert.rejects(provider.getDailyCandles('PRIVATE'));
 await snapshot.ensureSymbol('PRIVATE');
 const controls=require('../config/runtime-controls');
 let disabled='scheduledRefresh';
 t.mock.method(controls,'enabled',key=>key!==disabled);
 await snapshot.refreshScheduled();
 await assert.rejects(provider.getMarketData('background'));
 disabled='requestedResearch';
 await snapshot.ensureSymbol('INFY');
 await assert.rejects(provider.getMarketData());
 disabled='dailyResearch';
 await snapshot.refreshScheduled();
 await assert.rejects(provider.getDailyCandles('INFY'));
 for(const method of [calls,stocks,indices,refresh])assert.equal(method.mock.callCount(),0);
});
