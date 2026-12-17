import { describe, it, expect } from 'vitest';
import { reconcileHoldings } from './reconciliation';

const broker = {symbol:'INFY',exchange:'NSE',quantity:7,t1Quantity:0,averagePrice:1234.5};
const workspace = {symbol:'INFY',quantity:'7.0000',avgPrice:'1234.5000',source:'csv'};
const status = (rows, saved=[workspace]) => reconcileHoldings(rows,saved).map(row=>row.status);
describe('read-only broker reconciliation',()=>{
  it('compares exact bounded decimal values without rounding',()=>{
    expect(status([broker])).toEqual(['matching']);
    expect(status([{...broker,quantity:8}])).toEqual(['different']);
    expect(status([{...broker,averagePrice:1234.50001}])).toEqual(['different']);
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

describe('advisory import review',()=>{
  const clean={...broker,isin:'INE009A01021',instrumentToken:408065,product:'CNC',usedQuantity:0,collateralQuantity:0,mtfQuantity:0,realisedQuantity:7,discrepancy:false};
  const review=(rows)=>reconcileHoldings(rows,[])[0].importReview;
  it('never approves a real import, even when reported fields look clean',()=>{
    expect(review([clean])).toBe('schema_gate');
    expect(review([{...clean,isin:null}])).toBe('identity');
    expect(review([clean,{...clean,exchange:'BSE'}])).toBe('identity');
  });
  it('requires explicit zero unsettled, sold, pledged and financed quantities and no discrepancy',()=>{
    for(const change of [{usedQuantity:1},{collateralQuantity:1},{mtfQuantity:1},{mtfQuantity:null},{discrepancy:true},{discrepancy:null},{realisedQuantity:6},{product:null}]){
      expect(review([{...clean,...change}])).toBe('position');
    }
    expect(review([{...clean,t1Quantity:1}])).toBe('review');
    expect(review([{...clean,averagePrice:801.78125}])).toBe('schema_gate');
  });
});

it('requires review of linked positions even when displayed price and quantity match',()=>{
 for(const change of [{usedQuantity:1},{collateralQuantity:1},{mtfQuantity:1},{discrepancy:true}]){
   expect(status([{...broker,...change}])).toEqual(['restricted']);
 }
});

it('keeps special and incomplete rows visible without valuing unresolved quantities',()=>{
  const clean={...broker,isin:'INE009A01021',instrumentToken:408065,product:'CNC',usedQuantity:0,
    collateralQuantity:0,mtfQuantity:0,realisedQuantity:7,discrepancy:false,lastPrice:100};
  for(const change of [{usedQuantity:1},{collateralQuantity:1},{t1Quantity:1},{mtfQuantity:1},
    {discrepancy:true},{instrumentToken:null},{realisedQuantity:3},{mtfQuantity:null}]){
    const [row]=reconcileHoldings([{...clean,...change}],[workspace]);
    expect(row.reviewReason).toBeTruthy();
    expect(row.reportedCost).toBeNull();
    expect(row.reportedValue).toBeNull();
  }
  const [missing]=reconcileHoldings([{...clean,averagePrice:null}],[]);
  expect(missing.reportedCost).toBeNull();
  expect(missing.reportedValue).toBe('₹700.00');
});
