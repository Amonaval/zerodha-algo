import {describe,it,expect} from 'vitest';
import {effectiveInvestments,ownershipReviewKey} from './effectiveInvestments';
import {summarizePortfolio} from './portfolioCostMath';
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
  it('keeps ambiguous exchanges and restricted or duplicate rows unresolved',()=>{
    expect(effectiveInvestments([manual],[{...broker,exchange:'BSE'}]).complete.combined).toBe(false);
    expect(effectiveInvestments([],[broker,{...broker,exchange:'BSE'}]).zerodha).toHaveLength(0);
    expect(effectiveInvestments([],[{...broker,reviewReason:'Settlement pending'}]).complete.zerodha).toBe(false);
  });
});
