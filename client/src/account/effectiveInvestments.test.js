import {describe,it,expect} from 'vitest';
import {effectiveInvestments,ownershipReviewKey} from './effectiveInvestments';
import {summarizePortfolio,summarizeValuation,analyzePortfolio} from './portfolioCostMath';
const manual={symbol:'INFY',quantity:'3',avgPrice:'100.25',source:'manual',revision:1};
const broker={symbol:'INFY',exchange:'NSE',quantity:3,averagePrice:100.25,isin:'INE009A01021',instrumentToken:123,reviewReason:null};
describe('effective reviewed ownership',()=>{
  it('includes broker-only shares with exact acquisition cost',()=>{
    const model=effectiveInvestments([],[broker]);
    expect(model.complete.combined).toBe(true);
    expect(summarizePortfolio(model.combined,[]).total).toBe(30075000000n);
  });
  it('requires explicit overlap review and preserves saved ownership',()=>{
    const key=ownershipReviewKey(manual,broker);
    expect(effectiveInvestments([manual],[broker]).complete.combined).toBe(false);
    const same=effectiveInvestments([manual],[broker],{[key]:'same'});
    expect(same.combined[0].quantity).toBe('3.0000');
    expect(same.manual[0]).toBe(manual);
    expect(effectiveInvestments([manual],[broker],{[key]:'separate'}).combined[0].quantity).toBe('6.0000');
    expect(effectiveInvestments([manual],[{...broker,quantity:5}],{[key]:'same'}).complete.combined).toBe(false);
    expect(effectiveInvestments([{...manual,revision:2}],[broker],{[key]:'same'}).complete.combined).toBe(false);
  });
  it('preserves exact lot costs when a weighted average requires rounding',()=>{
    const saved={...manual,quantity:'2',avgPrice:'100.00'};
    const reported={...broker,quantity:1,averagePrice:101};
    const model=effectiveInvestments([saved],[reported],{[ownershipReviewKey(saved,reported)]:'separate'});
    expect(model.complete.combined).toBe(true);
    expect(model.combined[0].avgPrice).toBe('100.3333');
    expect(summarizePortfolio(model.combined,[]).total).toBe(30100000000n);
    const market={stale:false,stocks:[{symbol:'INFY',close:'1200'}]};
    expect(summarizeValuation(model.combined,[],market).profit).toBe(329900000000n);
    expect(analyzePortfolio(model.combined,market).holdings[0].pnlAbs).toBe(3299);
  });
  it('keeps ambiguous exchanges and restricted or duplicate rows unresolved',()=>{
    expect(effectiveInvestments([manual],[{...broker,exchange:'BSE'}]).complete.combined).toBe(false);
    expect(effectiveInvestments([],[broker,{...broker,exchange:'BSE'}]).zerodha).toHaveLength(0);
    expect(effectiveInvestments([],[{...broker,reviewReason:'Settlement pending'}]).complete.zerodha).toBe(false);
  });
});

it('never replaces the same manual record using two distinct broker instruments',()=>{
  const rows=[broker,{...broker,exchange:'BSE',isin:'INE467B01029',instrumentToken:456}];
  const model=effectiveInvestments([manual],rows,{[ownershipReviewKey(manual,rows[0])]:'same',[ownershipReviewKey(manual,rows[1])]:'same'});
  expect(model.zerodha).toHaveLength(2);
  expect(model.combined).toEqual([manual]);
  expect(model.complete.combined).toBe(false);
  expect(model.unresolved).toHaveLength(2);
});
