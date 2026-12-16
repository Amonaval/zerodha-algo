import { describe, it, expect } from 'vitest';
import { allocation, rupees, summarizePortfolio } from './portfolioCostMath.js';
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
