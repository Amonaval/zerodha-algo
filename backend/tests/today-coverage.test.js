const {test}=require('node:test');const assert=require('node:assert/strict');const {classify,expectedClose}=require('../utils/today-coverage');
const state={rsiZone:'building',trendBias:'uptrend',macdBias:'bullish',volumeBand:'normal'};
const entry={source:'Yahoo',candleDate:'2026-12-14',prevCandleDate:'2026-12-11',state,prevState:state};
test('completed weekday and weekend',()=>{assert.equal(expectedClose(Date.parse('2026-12-14T04:00:00Z')),'2026-12-11');assert.equal(expectedClose(Date.parse('2026-12-14T11:00:00Z')),'2026-12-14');assert.equal(expectedClose(Date.parse('2026-12-13T13:00:00Z')),'2026-12-11');});
test('complete current comparison',()=>assert.equal(classify('A',entry,{},'2026-12-14').comparison,'comparable'));
test('unknown, missing, failed and old never comparable',()=>{
  for(const [e,s,d] of [[null,{},'2026-12-14'],[{...entry,state:{...state,macdBias:'unknown'}},{},'2026-12-14'],[entry,{failed:['A']},'2026-12-14'],[entry,{},'2026-12-15']])assert.notEqual(classify('A',e,s,d).comparison,'comparable');
});
