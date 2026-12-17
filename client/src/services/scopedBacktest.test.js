import {parseDailyCandles,simulateSavedDraft} from './scopedBacktest';
const draft={id:'11111111-1111-4111-8111-111111111111',kind:'strategy',name:'Price review',symbol:'INFY',exchange:'NSE',condition:'price_above',threshold:'100',quantity:'2',stopLoss:'5',takeProfit:'10'};
const header='date,open,high,low,close,volume\n';
const csv=header+'2026-01-01,100,102,99,101,100\n2026-01-02,110,112,109,111,100\n2026-01-03,100,125,90,105,100';
const run=(overrides={})=>simulateSavedDraft({csv,draft,capital:'1000',slippageBps:'0',fee:'1',...overrides});
test('saved whole shares retain their meaning across decimal formats',()=>{
  expect(run({draft:{...draft,quantity:'2.0000'}}).trades).toEqual(run().trades);
  expect(()=>run({draft:{...draft,quantity:'2.0001'}})).toThrow();
});
test('prior close signal fills next open, gap stops execute at open and fees reconcile',()=>{
  const result=run();
  expect(result.trades).toEqual([{entryDate:'2026-01-02',exitDate:'2026-01-03',entry:'110.00',exit:'100.00',pnl:'-22.00',reason:'Stop gap',sign:-1}]);
  expect(result.final).toBe('978.00');
  expect(result.net).toBe('-22.00');
  expect(result.losses).toBe(1);
  expect(result).toEqual(run());
});
test('ambiguous intraday bar takes adverse stop and final bar cannot reopen',()=>{
  const result=run({csv:header+'2026-01-01,100,102,99,101,100\n2026-01-02,100,115,90,105,100\n2026-01-03,100,120,99,110,100'});
  expect(result.trades).toHaveLength(1);
  expect(result.trades[0]).toMatchObject({exit:'95.00',reason:'Stop',pnl:'-12.00'});
  expect(result.final).toBe('988.00');
});
test('slippage applies on both sides, final close exits and fixed quantity cannot exceed cash',()=>{
  const data=header+'2026-01-01,100,102,99,101,100\n2026-01-02,100,105,99,102,100\n2026-01-03,102,105,101,104,100';
  const result=run({csv:data,slippageBps:'100',fee:'0'});
  expect(result.trades[0]).toMatchObject({entry:'101.00',exit:'102.96',pnl:'3.92',reason:'End of history'});
  expect(result.net).toBe('3.92');
  expect(run({capital:'100'})).toMatchObject({skipped:1,trades:[],net:'0.00',final:'100.00'});
});
test('no signal and unsupported indicator or invalid data fail safely',()=>{
  expect(run({draft:{...draft,threshold:'999'}})).toMatchObject({trades:[],net:'0.00',drawdownPct:0});
  expect(()=>run({draft:{...draft,condition:'rsi_above'}})).toThrow();
  expect(()=>run({draft:{...draft,quantity:'1.5'}})).toThrow();
  expect(()=>parseDailyCandles(csv.replace('2026-01-03','2026-01-02'))).toThrow();
  expect(()=>parseDailyCandles(csv.replace('110,112,109,111','110,109,109,111'))).toThrow();
  expect(()=>parseDailyCandles(csv.replace('2026-01-03','2026-02-30'))).toThrow();
});
