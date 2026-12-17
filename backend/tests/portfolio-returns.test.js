'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {datedReturns,alignedReturnCorrelation}=require('../utils/portfolio-returns');
const make=(shift=0)=>Array.from({length:15},(_,i)=>({date:new Date(Date.UTC(2026,0,i+1+shift)).toISOString().slice(0,10),close:100+i*i}));
test('correlates matching return intervals, not price levels or row positions',()=>{
 const a=datedReturns(make()),b=a.map(row=>({...row,change:-row.change}));
 assert.deepEqual(alignedReturnCorrelation(a,b),{r:-1,samples:14});
 assert.equal(alignedReturnCorrelation(a,datedReturns(make(20))),null);
 assert.equal(alignedReturnCorrelation(a,b.slice(0,9)),null);
 assert.equal(alignedReturnCorrelation(a,b.map(row=>({...row,comparable:false}))),null);
 assert.equal(alignedReturnCorrelation(a,[...b,b[0]]),null);
});
test('zero variance is unknown, not zero correlation',()=>{
 const a=datedReturns(make());assert.equal(alignedReturnCorrelation(a,a.map(row=>({...row,change:0}))),null);
});
test('opening and closing flows must be timed, and unknown or invalid returns are excluded',()=>{
 const {closeReturn}=require('../utils/portfolio-model.mjs');
 assert.equal(closeReturn(10000n,13200n,2000n,0n),10);
 assert.equal(closeReturn(10000n,11500n,0n,500n),10);
 assert.equal(closeReturn(10000n,8500n,0n,-500n),-10);
 assert.equal(closeReturn(10000n,11000n,null,0n),null);
 assert.equal(closeReturn(10000n,0n,-10000n,0n),null);
 assert.equal(datedReturns([{date:'2026-02-30',close:15},{date:'2026-03-01',close:16}]).length,0);
});

test('linked investor performance requires continuous dated valuations and explicit flow timing',()=>{
 const {linkedReturn}=require('../utils/portfolio-model.mjs');
 const a={previousSession:'2026-12-11',session:'2026-12-14',open:10000n,atOpen:2000n,close:13200n,atClose:0n};
 const b={previousSession:a.session,session:'2026-12-15',open:a.close,atOpen:0n,close:11380n,atClose:-500n};
 // +10%, then -10% after a closing withdrawal: 1.1 * 0.9 - 1
 assert.equal(linkedReturn([a,b]),-1);
 for(const change of [{atOpen:null},{open:13000n},{previousSession:a.previousSession},{session:'2026-02-30'}])
   assert.equal(linkedReturn([a,{...b,...change}]),null);
 assert.equal(linkedReturn([]),null);
});

test('compact histories preserve dates, precision and gaps without aligning different sessions by position',()=>{
 const {compactHistories,expandHistory}=require('../utils/portfolio-model.mjs');
 const stocks=[make(),make().slice(3),make(1)].map(candles=>({evidence:{returnHistory:datedReturns(candles)}}));
 const wire=JSON.parse(JSON.stringify(compactHistories({stocks})));
 assert.equal(wire.stocks[0].evidence.returnHistory,undefined);
 assert.deepEqual(wire.stocks.map(row=>expandHistory(row,wire.intervals)),stocks);
});

test('portfolio pairs reuse dated histories and exclude duplicate, short and missing intervals',()=>{
 const {analyzePortfolio}=require('../utils/portfolio-model.mjs');
 const history=datedReturns(make());
 const holdings=Array.from({length:300},(_,i)=>({symbol:'ST'+i,quantity:'3',avgPrice:'100.25'}));
 let reads=0;
 const stocks=[history,[...history,history[0]],history.slice(0,9),history.map(r=>({...r,change:-r.change})),history]
   .map((rows,i)=>({symbol:holdings[i].symbol,close:'1200',evidence:{get returnHistory(){reads++;return rows;}}}));
 const result=analyzePortfolio(holdings,{stale:false,stocks});
 assert.deepEqual(result.correlations.map(c=>[c.symbolA,c.symbolB,c.r,c.samples]),[
   ['ST0','ST3',-1,14],['ST0','ST4',1,14],['ST3','ST4',-1,14],
 ]);
 assert.equal(result.summary.pricedHoldings,5);
 assert.equal(result.summary.portfolioValue,null);
 assert.equal(reads,stocks.length);
});
