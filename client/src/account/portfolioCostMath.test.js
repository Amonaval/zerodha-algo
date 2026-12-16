import { describe, it, expect } from 'vitest';
import { allocation, rupees, summarizePortfolio, summarizeValuation } from './portfolioCostMath.js';
const holding=(symbol,quantity,avgPrice)=>({symbol,quantity,avgPrice,source:'manual'});
describe('exact workspace acquisition-cost analytics',()=>{
  it('sums cost before rounding and sorts largest cost first',()=>{
    const s=summarizePortfolio([holding('TCS','2','1000'),holding('INFY','7','1234.50')],[{symbol:'INFY'}]);
    expect(s.available).toBe(true);
    expect(s.total).toBe(1064150000000n);
    expect(rupees(s.total)).toBe('₹10,641.50');
    expect(s.rows.map(row=>row.symbol)).toEqual(['INFY','TCS']);
    expect(s.untracked).toEqual(['TCS']);
    expect(s.largestWeight).toBe(81.21);
    expect(s.topFiveWeight).toBe(100);
  });
  it('retains exact precision even at the supported upper bounds',()=>{
    const s=summarizePortfolio([holding('A','100000000','100000000'),holding('B','0.0001','0.0001')],[]);
    expect(s.total).toBe(1000000000000000000000001n);
    expect(rupees(s.total)).toBe('₹10,00,00,00,00,00,00,000.00');
    expect(allocation(s.rows[1].cost,s.total)).toBe(0);
  });
  it('rounds once for display and handles empty data explicitly',()=>{
    const s=summarizePortfolio([holding('A','1','0.0049'),holding('B','1','0.0049')],[]);
    expect(rupees(s.total)).toBe('₹0.01');
    const empty=summarizePortfolio([],[]);
    expect(empty.total).toBe(0n);
    expect(empty.largestWeight).toBeNull();
    expect(empty.topFiveWeight).toBeNull();
  });
  it('fails closed on duplicate symbols or invalid numbers',()=>{
    for(const rows of [[holding('A','1','1'),holding('A','1','1')],[holding('A','1','0')],[holding('A','1e2','1')],[holding('A','1','1.00001')],[holding('A',1,'1')]])expect(summarizePortfolio(rows,[])).toEqual({available:false});
  });
});

it('keeps exact recorded cost and supplied market marks separate',()=>{
 const holdings=[{symbol:'INFY',quantity:'0.25',avgPrice:'100.04'},{symbol:'TCS',quantity:'2',avgPrice:'50'}];
 const market={stale:false,stocks:[{symbol:'INFY',close:'120.04',comparable:false},{symbol:'TCS',close:'45'}]};
 const complete=summarizeValuation(holdings,[],market);
 expect(complete.value).toBe(12001000000n);
 expect(complete.profit).toBe(-500000000n);
 const partial=summarizeValuation(holdings,[],{...market,stocks:market.stocks.slice(0,1)});
 expect(partial.covered).toBe(1);
 expect(partial.value).toBeNull();
 expect(partial.profit).toBeNull();
 expect(summarizeValuation(holdings,[],{...market,stale:true}).available).toBe(false);
});
