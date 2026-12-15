'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateEvents,projectEvents,safeLink}=require('../market-preview/events');
const ref='2026-12-15';
const raw={reviewedThrough:ref,coveredSymbols:['INFY','TCS'],items:[{symbol:'INFY',type:'filing',title:'Example disclosure',publishedDate:ref,eventDate:ref,url:'https://nsearchives.nseindia.com/corporate/example.pdf'}]};
test('event validation and projection are strict, synthetic links removed',()=>{
 const r=validateEvents(raw,{synthetic:false,referenceDate:ref});
 assert.equal(r.items.length,1);
 assert.deepEqual(projectEvents(r,new Set(['TCS'])).items,[]);
 assert.deepEqual(projectEvents(r,new Set(['TCS'])).coveredSymbols,['TCS']);
 assert.equal(validateEvents(raw,{synthetic:true,referenceDate:ref}).items[0].url,null);
 for(const url of ['javascript:alert(1)','https://nseindia.com.evil.invalid/a','https://user@nseindia.com/a','http://nseindia.com/a'])assert.equal(safeLink(url),null);
 assert.equal(validateEvents({...raw,items:[{...raw.items[0],url:'https://evil.invalid'}]},{synthetic:false,referenceDate:ref}),null);
 assert.equal(validateEvents({...raw,items:[{...raw.items[0],publishedDate:'2026-12-16'}]},{synthetic:false,referenceDate:ref}),null);
 assert.equal(validateEvents(raw,{synthetic:false,referenceDate:'2026-12-18'}).stale,true);
});
