const test = require('node:test');
const assert = require('node:assert/strict');
const { QuoteCoordinator } = require('../services/quote-coordinator');
test('deduplicates concurrent requests and reuses overlapping symbols', async () => {
  let now=0,calls=0; const q=new QuoteCoordinator({now:()=>now,wait:async ms=>{now+=ms;}});
  const fetch=async keys=>{calls++;return Object.fromEntries(keys.map(k=>[k,{last_price:1}]));};
  await Promise.all([q.get('one',['A','B'],fetch),q.get('one',['B','A'],fetch)]);
  await q.get('one',['A','C'],fetch);
  assert.equal(calls,2); await q.get('two',['A'],fetch); assert.equal(calls,3);
});
test('provider failure backs off without returning fake quotes', async () => {
  let now=0; const q=new QuoteCoordinator({now:()=>now,wait:async ms=>{now+=ms;}});
  await assert.rejects(q.get('one',['A'],async()=>{throw new Error('failed');}));
  await assert.rejects(q.get('one',['A'],async()=>({A:{}})),/cooling down/);
});
