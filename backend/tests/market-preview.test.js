'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateSnapshot,project,configureMarketPreview,createSharedPreview}=require('../market-preview/service');
const now=Date.parse('2026-12-15T12:00:00Z');
const raw={synthetic:false,source:'Approved source',session:'2026-12-15',previousSession:'2026-12-14',expectedSession:'2026-12-15',indices:[],stocks:[{symbol:'INFY',close:'1200',previousClose:'1250',comparable:true},{symbol:'TCS',close:'10',previousClose:'9',comparable:false}]};
test('allowlisted EOD projection, no synthetic in real mode, no noncomparable prior close',()=>{
 const result=validateSnapshot(raw,{now});
 assert.equal(result.stale,false);assert.equal(result.stocks[1].previousClose,null);
 assert.deepEqual(project(result,['INFY']).stocks.map(x=>x.symbol),['INFY']);
 assert.throws(()=>validateSnapshot({...raw,synthetic:true},{now}));
 assert.throws(()=>validateSnapshot({...raw,stocks:[raw.stocks[0],raw.stocks[0]]},{now}));
 assert.throws(()=>validateSnapshot({...raw,session:'2026-12-16'},{now}));
 assert.throws(()=>validateSnapshot(raw,{now:Date.parse('2026-12-15T09:00:00Z')}));
 assert.equal(validateSnapshot({...raw,expectedSession:'2026-12-16'},{now:Date.parse('2026-12-16T12:00:00Z')}).stale,true);
 assert.equal(configureMarketPreview({}),null);
 assert.throws(()=>configureMarketPreview({HOSTED_EOD_FILE:'x'}));
 assert.throws(()=>configureMarketPreview({HOSTED_EOD_FILE:'x',HOSTED_EOD_APPROVED_ACK:'true',NODE_ENV:'production'}));
});

test('optional shared sector indices validate and remain independent of private stock projection',()=>{
 const sectors=[{symbol:'NIFTYIT',close:'104',previousClose:'100',comparable:true},{symbol:'NIFTYBANK',close:'98',previousClose:'100',comparable:false}];
 const result=validateSnapshot({...raw,sectors},{now});
 assert.deepEqual(project(result,[]).stocks,[]);
 assert.deepEqual(project(result,[]).sectors,result.sectors);
 assert.equal(result.sectors[1].previousClose,null);
 assert.throws(()=>validateSnapshot({...raw,sectors:[{...sectors[0],symbol:'INFY'}]},{now}));
 assert.throws(()=>validateSnapshot({...raw,sectors:[sectors[0],sectors[0]]},{now}));
 assert.throws(()=>validateSnapshot({...raw,sectors:null},{now}));
 assert.equal(Object.hasOwn(validateSnapshot(raw,{now}),'sectors'),false);
});

test('five overlapping workspaces share one source load, cache hits and failure backoff',async()=>{
 let reads=0,time=now,broken=false;
 const service=createSharedPreview(async()=>{reads++;if(broken)throw Error('source unavailable');return raw;},{clock:()=>time,refreshMs:60_000,failureMs:15_000});
 const results=await Promise.all([['INFY'],['TCS'],['INFY','TCS'],['MISSING'],['INFY']].map(symbols=>service.read(symbols)));
 assert.equal(reads,1);
 assert.deepEqual(results.map(result=>result.stocks.map(row=>row.symbol)),[['INFY'],['TCS'],['INFY','TCS'],[],['INFY']]);
 results[0].stocks[0].close='1';
 assert.equal((await service.read(['INFY'])).stocks[0].close,'1200');
 await service.read(['TCS']);assert.equal(reads,1);
 time+=60_001;broken=true;
 const stale=await service.read(['INFY']);assert.equal(reads,2);assert.equal(stale.stale,true);assert.equal(stale.refreshFailed,true);
 await service.read(['TCS']);assert.equal(reads,2);
 time+=15_001;broken=false;
 assert.equal((await service.read(['INFY'])).stale,false);assert.equal(reads,3);
 await assert.rejects(service.read(['invalid symbol']));
});
test('initial source failure is backed off without inventing observations',async()=>{
 let reads=0;const service=createSharedPreview(async()=>{reads++;throw Error('missing');},{clock:()=>now});
 assert.deepEqual(await Promise.all([service.read(['INFY']),service.read(['TCS'])]),[null,null]);
 assert.equal(reads,1);assert.equal(await service.read(['INFY']),null);assert.equal(reads,1);
});

test('a split blocks raw comparisons and only verified, date-aligned history enters return analysis',()=>{
 const row={symbol:'INFY',close:'52',previousClose:'100',comparable:true};
 const events={reviewedThrough:raw.session,coveredSymbols:['INFY'],items:[
   {symbol:'INFY',type:'corporate_action',title:'Split',publishedDate:raw.previousSession,eventDate:raw.session,url:'https://www.nseindia.com/filings'}
 ]};
 const read=value=>validateSnapshot({...raw,events,stocks:[value]},{now});
 const before=read(row).stocks[0];
 assert.equal(before.comparable,false);
 assert.equal(before.previousClose,null);
 const adjusted={...row,previousClose:'50',adjustmentsVerified:true,
   adjustedHistory:[{date:raw.previousSession,close:'50',token:'ignored'},{date:raw.session,close:'52'}]};
 const {derive}=require('../services/observations');
 const after=derive(read(adjusted)).stocks[0];
 assert.equal(after.comparable,true);
 assert.ok(Math.abs(after.evidence.returnHistory[0].change-0.04)<1e-12);
 assert.equal(JSON.stringify(after).includes('ignored'),false);
 assert.throws(()=>read({...adjusted,previousClose:'100'}));
 assert.throws(()=>read({...adjusted,adjustedHistory:[...adjusted.adjustedHistory].reverse()}));
});

test('IST holiday, exceptional Saturday and a close boundary invalidate warm reads',async()=>{
 const {expectedClose,previousSession}=require('../utils/today-coverage');
 const calendar={'2026-12-11':null,'2026-12-12':'18:30'};
 let time=Date.parse('2026-12-12T12:59Z');
 assert.equal(expectedClose(time,calendar),'2026-12-10');
 assert.equal(previousSession('2026-12-14',calendar),'2026-12-12');
 const file={...raw,session:'2026-12-10',previousSession:'2026-12-09',expectedSession:'2026-12-10'};
 const feed=createSharedPreview(async()=>file,{calendar,clock:()=>time,refreshMs:120000});
 assert.equal((await feed.universe()).stale,false);
 time+=60000;
 assert.equal(expectedClose(time,calendar),'2026-12-12');
 assert.equal((await feed.universe()).freshness,'delayed');
 assert.throws(()=>validateSnapshot({...file,session:'2026-12-11',expectedSession:'2026-12-11'},{now,calendar}));
 assert.equal(validateSnapshot({...raw,previousSession:'2026-12-11'},{now}).stocks[0].comparable,false);
});

test('bonus and dividend need adjustment evidence, incomplete history cannot bridge a gap',()=>{
 const stock=raw.stocks[0];
 for(const title of ['1:1 bonus','Cash dividend']){
   const events={reviewedThrough:raw.session,coveredSymbols:['INFY'],items:[
     {symbol:'INFY',type:'corporate_action',title,publishedDate:raw.previousSession,eventDate:raw.session,url:'https://www.nseindia.com/event'}
   ]};
   assert.equal(validateSnapshot({...raw,events},{now}).stocks[0].previousClose,null);
   assert.equal(validateSnapshot({...raw,events:{...events,items:[{}]}},{now}).stocks[0].comparable,false);
 }
 const adjustedHistory=[{date:'2026-12-10',close:'900'},{date:raw.previousSession,close:'1250'},{date:raw.session,close:'1200'}];
 assert.throws(()=>validateSnapshot({...raw,stocks:[{...stock,adjustmentsVerified:true,adjustedHistory}]},{now}));
});

test('real stock pairs without review are withheld, timestamps must describe a completed close',()=>{
 const observedAt='2026-12-15T11:00:00Z';
 const snapshot=validateSnapshot({...raw,observedAt},{now});
 assert.equal(snapshot.observedAt,observedAt);
 assert.equal(snapshot.stocks[0].previousClose,null);
 const events={reviewedThrough:raw.session,coveredSymbols:['INFY'],items:[]};
 assert.equal(validateSnapshot({...raw,events},{now}).stocks[0].previousClose,'1250');
 for(const time of ['2026-12-15T08:00:00Z','2026-12-15T13:00:00Z','invalid'])
   assert.throws(()=>validateSnapshot({...raw,observedAt:time},{now}));
});
