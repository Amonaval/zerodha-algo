'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateSnapshot,project,configureMarketPreview}=require('../market-preview/service');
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
