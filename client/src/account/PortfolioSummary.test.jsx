import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import PortfolioSummary from './PortfolioSummary.jsx';
describe('portfolio intelligence',()=>{
  it('shows actual saved acquisition cost with market value explicitly unavailable',()=>{
    render(<PortfolioSummary holdings={[{symbol:'INFY',quantity:'7',avgPrice:'1234.50'}]} watchlist={[]}/>);
    expect(screen.getByRole('heading',{name:'Portfolio intelligence'})).toBeTruthy();
    expect(screen.getByRole('table',{name:'Acquisition cost allocation'})).toBeTruthy();
    expect(screen.getAllByText('₹8,641.50').length).toBe(2);
    expect(screen.getByText(/Market price coverage is unavailable/)).toBeTruthy();
    expect(screen.getByText(/1 of 1 holdings not explicitly followed/)).toBeTruthy();
  });
});

it('shows supplied valuation and refuses to label a partial mark as a portfolio total',()=>{
 const holdings=[{symbol:'INFY',quantity:'2',avgPrice:'100'},{symbol:'TCS',quantity:'1',avgPrice:'100'}];
 const market={stale:false,synthetic:true,source:'Fixture',session:'2026-12-15',stocks:[{symbol:'INFY',close:'120',comparable:false},{symbol:'TCS',close:'110'}]};
 const {rerender}=render(<PortfolioSummary holdings={holdings} watchlist={[]} market={market} embedded/>);
 expect(screen.getByText('₹350.00')).toBeTruthy();
 expect(screen.getByText('+₹50.00')).toBeTruthy();
 rerender(<PortfolioSummary holdings={holdings} watchlist={[]} market={{...market,stocks:market.stocks.slice(0,1)}} embedded/>);
 expect(screen.queryByText('₹350.00')).toBeNull();
 expect(screen.getByText(/Partial coverage only/)).toBeTruthy();
 expect(screen.getByText('+₹40.00')).toBeTruthy();
 expect(screen.getByText('Gain/loss · covered holdings')).toBeTruthy();
});
