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
