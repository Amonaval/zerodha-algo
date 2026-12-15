import { describe, it, expect } from 'vitest';
import { reconcileHoldings } from './reconciliation';

const broker = {symbol:'INFY',exchange:'NSE',quantity:7,t1Quantity:0,averagePrice:1234.5};
const workspace = {symbol:'INFY',quantity:'7.0000',avgPrice:'1234.5000',source:'csv'};
const status = (rows, saved=[workspace]) => reconcileHoldings(rows,saved).map(row=>row.status);
describe('read-only broker reconciliation',()=>{
  it('compares exact bounded decimal values without rounding',()=>{
    expect(status([broker])).toEqual(['matching']);
    expect(status([{...broker,quantity:8}])).toEqual(['different']);
    expect(status([{...broker,averagePrice:1234.50001}])).toEqual(['incomplete']);
  });
  it('does not combine pending or missing T1 quantities',()=>{
    expect(status([{...broker,t1Quantity:1}])).toEqual(['pending']);
    expect(status([{...broker,t1Quantity:null}])).toEqual(['incomplete']);
  });
  it('does not conflate exchange or duplicate broker keys',()=>{
    expect(status([{...broker,exchange:'BSE'}])).toEqual(['unsupported','workspace_only']);
    expect(status([broker,broker])).toEqual(['duplicate','duplicate']);
  });
  it('distinguishes unmatched and empty holdings without mutation',()=>{
    expect(status([broker],[])).toEqual(['broker_only']);
    expect(status([])).toEqual(['workspace_only']);
    expect(status([],[])).toEqual([]);
    const saved=Object.freeze({...workspace});
    expect(reconcileHoldings([Object.freeze({...broker})],[saved])[0].existing).toEqual(saved);
  });
  it('normalizes only the explicit synthetic fixture shape',()=>{
    expect(reconcileHoldings([{symbol:'INFY',quantity:'7',avgPrice:'1234.50'}],[workspace],true)[0].status).toBe('matching');
    expect(status([{symbol:'INFY',quantity:'7',avgPrice:'1234.50'}])).toEqual(['unsupported','workspace_only']);
  });
});
