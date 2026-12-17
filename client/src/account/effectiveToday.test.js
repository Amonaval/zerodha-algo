import {describe,it,expect} from 'vitest';
import {buildToday} from './todayBriefModel';
import {buildPulse} from './marketPulseMath';
const infy={symbol:'INFY',quantity:'3',avgPrice:'100.25',source:'broker',exchange:'NSE'};
const market={stale:false,stocks:[{symbol:'INFY',close:'1200',previousClose:'1250',comparable:true}],indices:[]};
describe('effective Today ownership',()=>{
  it('uses the same reviewed shares for value and daily movement',()=>{
    const pulse=buildPulse([infy],buildToday([infy],[],{effective:true}),market);
    expect(pulse.change).toBe(-15000000000n);
    expect(pulse.returnPct).toBe(-4);
  });
  it('does not borrow NSE marks for BSE or claim unresolved totals',()=>{
    const holdings=[infy,{...infy,exchange:'BSE',quantity:'2'}];
    const pulse=buildPulse(holdings,buildToday(holdings,[],{effective:true}),market);
    expect(pulse.ownedCovered).toBe(1);
    expect(pulse.value).toBeNull();
    expect(pulse.observedChange).toBeNull();
    expect(buildPulse([infy],buildToday([infy],[],{effective:true,complete:false}),market,{complete:false}).change).toBeNull();
  });
  it('keeps raw movement distinct from comparable returns',()=>{
    const raw={...market,stocks:[{symbol:'INFY',close:'1200',observedPreviousClose:'1250',comparable:false}]};
    const pulse=buildPulse([infy],buildToday([infy],[],{effective:true}),raw);
    expect(pulse.returnPct).toBeNull();
    expect(pulse.observedPct).toBe(-4);
  });
  it('keeps large reviewed portfolios visible without changing saved limits',()=>{
    const holdings=Array.from({length:130},(_,i)=>({...infy,symbol:'STOCK'+i}));
    expect(buildToday(holdings,[],{effective:true}).uniqueCount).toBe(130);
    expect(buildToday(holdings,[]).available).toBe(false);
  });
});
