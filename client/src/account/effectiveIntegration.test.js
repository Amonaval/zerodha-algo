import {describe,it,expect} from 'vitest';
import {reconcileHoldings} from './reconciliation';
import {effectiveInvestments,ownershipReviewKey,reportedBrokerValuation} from './effectiveInvestments';
import {summarizePortfolio,summarizeValuation,analyzePortfolio} from './portfolioCostMath';
import {buildToday} from './todayBriefModel';
import {buildPulse} from './marketPulseMath';
import {brokerStockRows} from '../services/brokerStocks';
const infy={symbol:'INFY',exchange:'NSE',quantity:3,t1Quantity:0,averagePrice:100.25,lastPrice:1201,
  isin:'INE009A01021',instrumentToken:408065,product:'CNC',usedQuantity:0,collateralQuantity:0,
  realisedQuantity:3,mtfQuantity:0,discrepancy:false};
const tcs={symbol:'TCS',quantity:'2',avgPrice:'1000',source:'csv',revision:1};
const market={stale:false,synthetic:false,stocks:[
  {symbol:'INFY',close:'1200',previousClose:'1250',comparable:true},
  {symbol:'TCS',close:'1000',previousClose:'1000',comparable:true},
  {symbol:'ITC',close:'500',previousClose:'400',comparable:true}],indices:[]};
const report=rows=>reconcileHoldings(rows,[]);
describe('reviewed ownership integration golden fixtures',()=>{
  it('projects the same exact broker quantities through portfolio, Today and My Stocks',()=>{
    const reviewed=report([infy]);
    expect(reviewed[0].reviewReason).toBeNull();
    const result=effectiveInvestments([],reviewed);
    expect(result.complete.combined).toBe(true);
    const brief=buildToday(result.combined,[],{effective:true});
    const value=summarizeValuation(result.combined,[],market),pulse=buildPulse(result.combined,brief,market);
    expect(summarizePortfolio(result.combined,[]).total).toBe(30075000000n);
    expect(value.value).toBe(360000000000n);
    expect(value.profit).toBe(329925000000n);
    expect(pulse.change).toBe(-15000000000n);
    expect(pulse.returnPct).toBe(-4);
    expect(analyzePortfolio(result.combined,market).holdings[0].pnlAbs).toBe(3299.25);
    expect(brokerStockRows(brief.rows,reviewed)).toHaveLength(1);
  });
  it('keeps CSV, broker and followed-only research distinct; unfollowing never changes ownership',()=>{
    const reviewed=report([infy]),model=effectiveInvestments([tcs],reviewed);
    const follows=[{symbol:'ITC'},{symbol:'INFY'}];
    const brief=buildToday(model.combined,follows,{effective:true});
    expect(brief.uniqueCount).toBe(3);
    expect(brief.holdingCount).toBe(2);
    expect(brief.watchOnlyCount).toBe(1);
    expect(model.manual).toEqual([tcs]);
    expect(model.zerodha).toHaveLength(1);
    expect(summarizeValuation(model.combined,follows,market).value).toBe(560000000000n);
    expect(buildPulse(model.combined,brief,market).change).toBe(-15000000000n);
    expect(buildToday(model.combined,[follows[0]],{effective:true}).holdingCount).toBe(2);
  });
  it('withholds totals for unresolved overlap, BSE missing coverage and duplicated identifiers',()=>{
    const reviewed=report([infy]),saved={symbol:'INFY',quantity:'3',avgPrice:'100.25',source:'manual',revision:1};
    const unresolved=effectiveInvestments([saved],reviewed);
    expect(unresolved.complete.combined).toBe(false);
    const same=effectiveInvestments([saved],reviewed,{[ownershipReviewKey(saved,reviewed[0])]:'same'});
    expect(same.combined[0].quantity).toBe('3.0000');
    const bse=effectiveInvestments([],report([{...infy,exchange:'BSE'}]));
    expect(bse.complete.combined).toBe(true);
    expect(summarizeValuation(bse.combined,[],market).value).toBeNull();
    expect(buildPulse(bse.combined,buildToday(bse.combined,[],{effective:true}),market).change).toBeNull();
    const duplicate=report([infy,{...infy,symbol:'OTHER',isin:'INE467B01029'}]);
    expect(effectiveInvestments([],duplicate).zerodha).toHaveLength(0);
    expect(duplicate.every(row=>row.reviewReason)).toBe(true);
  });
  it('retains coverage across 100 saved, 25 follows and additional broker instruments',()=>{
    const saved=Array.from({length:100},(_,i)=>({symbol:'S'+i,quantity:'1',avgPrice:'1',source:'manual'}));
    const followed=Array.from({length:25},(_,i)=>({symbol:'W'+i}));
    const reviewed=report(Array.from({length:30},(_,i)=>({...infy,symbol:'B'+i,isin:'INE'+String(i).padStart(8,'0')+'1',instrumentToken:1000+i})));
    const model=effectiveInvestments(saved,reviewed),brief=buildToday(model.combined,followed,{effective:true});
    expect(model.complete.combined).toBe(true);
    expect(brief.holdingCount).toBe(130);
    expect(brief.uniqueCount).toBe(155);
    expect(brief.watchCapacity).toBe(0);
    expect(summarizeValuation(model.combined,followed,market).value).toBeNull();
  });
});

it('accepts actual six-decimal Zerodha costs without premature per-share rounding',()=>{
  const reviewed=report([
    {...infy,symbol:'CEINSYS',exchange:'BSE',quantity:82,realisedQuantity:82,averagePrice:654.758536,lastPrice:590},
    {...infy,symbol:'DHANUKA',quantity:18,realisedQuantity:18,averagePrice:853.844444,isin:'INE467B01029',instrumentToken:123456},
  ]);
  const model=effectiveInvestments([],reviewed);
  expect(model.unresolved).toHaveLength(0);
  expect(model.combined).toHaveLength(2);
  expect(summarizePortfolio(model.combined,[]).total).toBe(6905939994400n);
  const saved={symbol:'DHANUKA',quantity:'2',avgPrice:'800',source:'manual',revision:1};
  const key=ownershipReviewKey(saved,reviewed[1]);
  const separate=effectiveInvestments([saved],[reviewed[1]],{[key]:'separate'});
  expect(summarizePortfolio(separate.combined,[]).total).toBe(1696919999200n);
  expect(effectiveInvestments([saved],[{...reviewed[1],averagePrice:853.844445}],{[key]:'separate'}).complete.combined).toBe(false);
});

it('reports undated BSE broker marks separately and withholds incomplete broker gain',()=>{
  const rows=report([{...infy,exchange:'BSE',lastPrice:590,quantity:82,realisedQuantity:82,averagePrice:654.758536}]);
  const model=effectiveInvestments([],rows),mark=reportedBrokerValuation(model,rows,true);
  expect(mark.value).toBe(4838000000000n);
  expect(mark.profit).toBe(-531019995200n);
  expect(mark.complete).toBe(true);
  expect(reportedBrokerValuation(model,rows,false)).toBeNull();
  expect(summarizeValuation(model.combined,[],market).value).toBeNull();
  const partial=reportedBrokerValuation(model,[...rows,{...infy,symbol:'OTHER'}],true);
  expect(partial.complete).toBe(false);
  expect(partial.profit).toBeNull();
});

it('includes ordinary T1 purchases exactly once, while retaining restriction checks',()=>{
  // Synthetic T1 quantities only. Neither founder example supplied a T1 count.
  const pending={...infy,symbol:'KKCL',quantity:100,realisedQuantity:100,t1Quantity:10,averagePrice:402.2625};
  const rows=report([pending]);expect(rows[0].pendingEligible).toBe(true);
  const model=effectiveInvestments([],rows);
  expect(model.zerodha[0].quantity).toBe('110.0000');
  expect(model.zerodha[0].settlementPending).toBe(10);
  expect(model.complete.zerodha).toBe(true);
  expect(effectiveInvestments([],report([{...pending,usedQuantity:1}])).complete.zerodha).toBe(false);
  const allT1=effectiveInvestments([],report([{...pending,quantity:0,realisedQuantity:0,t1Quantity:10}]));
  expect(allT1.zerodha[0].quantity).toBe('10.0000');
});
it('allows explicit same-share cross-exchange confirmation without changing saved records',()=>{
  const saved={symbol:'ICICIBANK',quantity:'18',avgPrice:'1241.2',source:'manual',revision:1};
  const rows=report([{...infy,symbol:'ICICIBANK',exchange:'BSE',quantity:18,realisedQuantity:18,averagePrice:1241.2}]);
  const before=effectiveInvestments([saved],rows);
  expect(before.overlaps[0].crossExchange).toBe(true);
  expect(before.complete.combined).toBe(false);
  const model=effectiveInvestments([saved],rows,{[ownershipReviewKey(saved,rows[0])]:'same'});
  expect(model.combined).toHaveLength(1);
  expect(model.combined[0].exchange).toBe('BSE');
  expect(model.manual[0]).toBe(saved);
});

it('extends the SILVERBEES average once and rejects contradictory settlement fields',()=>{
  const silver={...infy,symbol:'SILVERBEES',quantity:590,realisedQuantity:590,
    t1Quantity:7, // synthetic pending delivery for this regression only
    averagePrice:197.89868852459017};
  const model=effectiveInvestments([],report([silver]));
  expect(model.combined[0]).toMatchObject({quantity:'597.0000',settlementPending:7});
  expect(summarizePortfolio(model.combined,[]).total).toBe(11814551704918n);
  for(const realisedQuantity of [null,589,597]){
    const disputed=effectiveInvestments([],report([{...silver,realisedQuantity}]));
    expect(disputed.complete.zerodha).toBe(false);
    expect(disputed.combined).toEqual([]);
  }
});
