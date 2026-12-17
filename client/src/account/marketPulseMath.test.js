import { describe,it,expect } from 'vitest';
import {buildPulse,signedMoney,signedPct} from './marketPulseMath.js';
import {buildToday} from './todayBriefModel.js';
const holdings=[{symbol:'INFY',quantity:'7',avgPrice:'1234.50',source:'manual'},{symbol:'TCS',quantity:'2',avgPrice:'1000',source:'csv'}];
const stock=(symbol,close,previousClose,comparable=true)=>({symbol,close,previousClose,comparable});
const market={stale:false,stocks:[stock('INFY','1200','1250'),stock('TCS','1050','1000')],indices:[]};
describe('daily pulse',()=>{
  it('uses exact saved quantities and close pairs, not cost',()=>{
    const result=buildPulse(holdings,buildToday(holdings,[]),market);
    expect(result.covered).toBe(2);
    expect(result.contributions.map(row=>[row.symbol,signedMoney(row.change)])).toEqual([['TCS','+₹100.00'],['INFY','−₹350.00']]);
    expect(result.value).toBe(1050000000000n);
    expect(signedMoney(result.change)).toBe('−₹250.00');
    expect(signedPct(result.returnPct)).toBe('-2.33%');
  });
  it('never reports partial or stale portfolio change as total',()=>{
    const brief=buildToday(holdings,[]);
    expect(buildPulse(holdings,brief,{...market,stocks:[market.stocks[0]]}).change).toBeNull();
    expect(buildPulse(holdings,brief,{...market,stale:true}).covered).toBe(0);
    expect(buildPulse(holdings,brief,{...market,stocks:[stock('INFY','1200','1250',false),market.stocks[1]]}).ownedCovered).toBe(1);
    expect(buildPulse([],buildToday([],[]),market).value).toBeNull();
  });
});

it('only compares with a same-bundle benchmark when all held close pairs are known',()=>{
 const brief=buildToday(holdings,[]);
 const withIndex={...market,indices:[stock('NIFTY50','101','100')]};
 expect(buildPulse(holdings,brief,withIndex).benchmarkGap).toBeCloseTo(-3.33,2);
 expect(buildPulse(holdings,brief,{...withIndex,stocks:[market.stocks[0]]}).benchmarkGap).toBeNull();
});

it('rounds benchmark spread once and excludes duplicate holdings',()=>{
 const rows=[holdings[0]],brief=buildToday(rows,[]);
 const data={...market,stocks:[stock('INFY','100.006','100')],indices:[stock('NIFTY50','100.004','100')]};
 expect(buildPulse(rows,brief,data).benchmarkGap).toBe(0);
 expect(buildPulse([...rows,...rows],brief,data).change).toBeNull();
});
