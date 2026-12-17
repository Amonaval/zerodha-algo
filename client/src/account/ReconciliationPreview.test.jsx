import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import ReconciliationPreview from './ReconciliationPreview';

describe('portfolio reconciliation preview',()=>{
  it('shows differences, source and read-only boundary',()=>{
    render(<ReconciliationPreview holdings={[{symbol:'INFY',exchange:'NSE',quantity:8,t1Quantity:0,averagePrice:1234.5}]} workspaceHoldings={[{symbol:'INFY',quantity:'7',avgPrice:'1234.5',source:'csv'}]} synthetic={false}/>);
    expect(screen.getByRole('table',{name:'Portfolio reconciliation'})).toBeTruthy();
    expect(screen.getByText('Values differ')).toBeTruthy();
    expect(screen.getByText('csv')).toBeTruthy();
    expect(screen.getByText(/Nothing is imported, merged or deleted/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

const bse={exchange:'BSE',symbol:'CEINSYS',quantity:3,averagePrice:100.25,t1Quantity:0,isin:'INE009A01021',
  instrumentToken:123,product:'CNC',usedQuantity:0,collateralQuantity:0,mtfQuantity:0,realisedQuantity:3,discrepancy:false};
it('keeps a BSE holding separate from an identically named NSE record and shows only reported marks',()=>{
  const props={workspaceHoldings:[{symbol:'CEINSYS',quantity:'3',avgPrice:'100.25'}],synthetic:false};
  const view=render(<ReconciliationPreview {...props} holdings={[bse]}/>);
  expect(screen.getByText('BSE:CEINSYS')).toBeTruthy();
  expect(screen.getByText('NSE:CEINSYS')).toBeTruthy();
  expect(screen.getByText('₹300.75')).toBeTruthy();
  expect(screen.getByText('Price unavailable')).toBeTruthy();
  view.rerender(<ReconciliationPreview {...props} holdings={[{...bse,lastPrice:1200}]}/>);
  expect(screen.getByText('₹3,600.00')).toBeTruthy();
  expect(screen.queryByText('Reported values match')).toBeNull();
});
it('flags repeated ISIN on both exchanges and withholds ambiguous amounts',()=>{
  render(<ReconciliationPreview workspaceHoldings={[]} holdings={[bse,{...bse,exchange:'NSE'}]}/>);
  expect(screen.getAllByText(/Same ISIN/)).toHaveLength(2);
  expect(screen.queryByText('₹300.75')).toBeNull();
});
