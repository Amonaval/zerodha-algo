import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import ReconciliationPreview from './ReconciliationPreview';

describe('portfolio reconciliation preview',()=>{
  it('shows differences, source and read-only boundary',()=>{
    render(<ReconciliationPreview holdings={[{symbol:'INFY',exchange:'NSE',quantity:8,t1Quantity:0,averagePrice:1234.5}]} workspaceHoldings={[{symbol:'INFY',quantity:'7',avgPrice:'1234.5',source:'csv'}]} synthetic={false}/>);
    expect(screen.getByRole('table',{name:'Portfolio reconciliation'})).toBeTruthy();
    expect(screen.getByText('Values differ')).toBeTruthy();
    expect(screen.getByText('csv')).toBeTruthy();
    expect(screen.getByText(/No import, merge or deletion/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
