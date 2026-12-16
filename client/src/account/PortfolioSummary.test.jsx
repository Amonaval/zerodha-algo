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
    expect(screen.getByText(/1 of 1 holdings not on My Stocks/)).toBeTruthy();
  });
});
