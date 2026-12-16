import { describe,it,expect } from 'vitest';
import { buildToday } from './todayBriefModel.js';
const h=(symbol,quantity='1',avgPrice='1',source='manual')=>({symbol,quantity,avgPrice,source});
describe('personal Today from saved records only',()=>{
  it('deduplicates the union, ranks holdings by exact acquisition cost and separates watch-only',()=>{
    const result=buildToday([h('TCS','1','10'),h('INFY','2','20','csv')],[{symbol:'INFY'},{symbol:'WIPRO'},{symbol:'ABB'}]);
    expect(result).toEqual({available:true,rows:[
      {symbol:'INFY',owned:true,tracked:true,weight:80,source:'csv'},
      {symbol:'TCS',owned:true,tracked:false,weight:20,source:'manual'},
      {symbol:'ABB',owned:false,tracked:true,weight:null,source:'watchlist'},
      {symbol:'WIPRO',owned:false,tracked:true,weight:null,source:'watchlist'}],
      uniqueCount:4,holdingCount:2,watchCount:3,trackedHoldingCount:1,untrackedCount:1,watchOnlyCount:2,watchCapacity:22});
  });
  it('handles empty and watch-only accounts without fabricated allocation',()=>{
    expect(buildToday([],[]).rows).toEqual([]);
    expect(buildToday([],[{symbol:'INFY'}]).rows[0].weight).toBeNull();
    expect(buildToday([],[{symbol:'INFY'}]).holdingCount).toBe(0);
  });
  it('fails closed for invalid or duplicate records and respects capacity',()=>{
    expect(buildToday([h('A','0')],[])).toEqual({available:false});
    expect(buildToday([h('A'),h('A')],[])).toEqual({available:false});
    expect(buildToday([],[{symbol:'A'},{symbol:'A'}])).toEqual({available:false});
    expect(buildToday([],[null])).toEqual({available:false});
    expect(buildToday([],Array.from({length:25},(_,i)=>({symbol:'S'+i}))).watchCapacity).toBe(0);
    expect(buildToday([],Array.from({length:26},(_,i)=>({symbol:'S'+i})))).toEqual({available:false});
  });
  it('does not mutate inputs or trust broker source labels',()=>{
    const holdings=Object.freeze([Object.freeze(h('INFY','1','1','broker'))]);
    const watchlist=Object.freeze([]);
    expect(buildToday(holdings,watchlist).rows[0].source).toBe('unknown');
    expect(holdings[0].source).toBe('broker');
  });
});
