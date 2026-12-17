'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {DailyAcquisition,dailyWindow}=require('../services/daily-acquisition');
function fixture(t){
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'equitysaar-daily-'));
  t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
  let time=Date.parse('2026-12-17T03:00:00Z');
  const options={directory,now:()=>time};
  return {create:()=>new DailyAcquisition(options),at:stamp=>{time=Date.parse(stamp);}};
}
test('two IST windows, overlap and restart use only one acquisition per window',async t=>{
  const f=fixture(t);let calls=0;
  const load=async()=>[{close:++calls}];
  const a=f.create();
  const [one,two]=await Promise.all([a.read('INFY',load),a.read('INFY',load)]);
  one.value[0].close=999;
  assert.equal(two.value[0].close,1);
  assert.equal(calls,1);
  f.at('2026-12-17T10:59:59Z');
  assert.equal((await f.create().read('INFY',load)).value[0].close,1);
  f.at('2026-12-17T11:00:00Z');
  assert.equal((await f.create().read('INFY',load)).value[0].close,2);
  f.at('2026-12-17T18:00:00Z');
  assert.equal((await f.create().read('INFY',load)).value[0].close,2);
  assert.equal(calls,2);
  f.at('2026-12-18T03:00:00Z');
  assert.equal((await f.create().read('INFY',load)).value[0].close,3);
  f.at('2026-12-19T12:00:00Z');
  assert.equal((await f.create().read('INFY',load)).value[0].close,3);
  await assert.rejects(f.create().read('TCS',load),e=>e.deferred===true);
  assert.equal(calls,3);
});
test('failure consumes slot, last good remains labelled, budget deferral does not consume slot',async t=>{
  const f=fixture(t);let calls=0;
  const load=async()=>{calls++;return [{close:120}];};
  const a=f.create();await a.read('INFY',load);
  f.at('2026-12-17T11:00:00Z');
  await assert.rejects(a.read('INFY',async()=>{calls++;throw Error('offline');}),e=>e.stale&&e.lastGood.value[0].close===120);
  await assert.rejects(f.create().read('INFY',load),e=>e.stale&&e.lastGood.value[0].close===120);
  assert.equal(calls,2);
  await assert.rejects(a.read('TCS',async()=>{throw Object.assign(Error('budget'),{deferred:true});}),e=>e.deferred);
  assert.equal((await a.read('TCS',load)).value[0].close,120);
  f.at('2026-12-18T03:00:00Z');
  assert.equal((await a.read('INFY',load)).value[0].close,120);
  assert.equal(calls,4);
});
test('cold stock before the morning refresh consumes that morning slot',async t=>{
  const f=fixture(t);let calls=0;
  const load=async()=>++calls;
  f.at('2026-12-17T01:00:00Z');
  assert.equal((await f.create().read('INFY',load)).value,1);
  f.at('2026-12-17T03:00:00Z');
  assert.equal((await f.create().read('INFY',load)).value,1);
  assert.equal(dailyWindow(Date.parse('2026-12-17T03:00:00Z')).phase,'am');
});
