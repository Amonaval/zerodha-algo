import {instrumentKey,units,summarizePortfolio,brokerPrice,brokerAverageUnits,brokerCost} from './portfolioCostMath.js';

// A pure private projection, never a saved-workspace write. Decisions bind to
// the specific quantities, acquisition prices and revision reviewed.
const identity=row=>[instrumentKey(row),row.isin??null,row.instrumentToken??null,
  units(String(row.quantity))?.toString()??null,row.t1Quantity??null,
  brokerPrice(row.avgPrice??row.averagePrice)?.canonical??null,row.revision??null,row.source??null];
export const ownershipReviewKey=(manual,broker)=>JSON.stringify([identity(manual),identity(broker)]);
const decimal=value=>String(value/10000n)+'.'+String(value%10000n).padStart(4,'0');

export function effectiveInvestments(saved,rows=[],decisions={}){
  const manual=saved.slice(),zerodha=[],combined=saved.slice(),unresolved=[],overlaps=[];
  const validSaved=summarizePortfolio(manual,[]).available;
  const keyCount=new Map(),isinCount=new Map(),tokenCount=new Map();
  for(const row of rows){
    const key=instrumentKey(row);
    keyCount.set(key,(keyCount.get(key)||0)+1);
    if(row.isin)isinCount.set(row.isin,(isinCount.get(row.isin)||0)+1);
    if(Number.isSafeInteger(row.instrumentToken)&&row.instrumentToken>0)tokenCount.set(row.instrumentToken,(tokenCount.get(row.instrumentToken)||0)+1);
  }
  const matchManual=(item,row)=>instrumentKey(item)===instrumentKey(row)||item.symbol===row.symbol||(item.isin&&item.isin===row.isin);
  const manualMatchCounts=new Map(manual.map(item=>[item,rows.filter(row=>matchManual(item,row)).length]));
  for(const row of rows){
    const key=instrumentKey(row);
    const pending=row.pendingEligible===true&&Number.isSafeInteger(row.t1Quantity)&&row.t1Quantity>0&&Number.isSafeInteger(row.quantity)&&row.quantity>=0;
    const quantity=units(String(pending?row.quantity+row.t1Quantity:row.quantity)),price=brokerAverageUnits(row.averagePrice);
    const cost=brokerCost(quantity,row.averagePrice);
    if(!key||!row.exchange||(row.reviewReason&&!pending)||quantity===null||price===null||price<=0n||cost===null||
      !/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(row.isin||'')||
      !Number.isSafeInteger(row.instrumentToken)||row.instrumentToken<=0||
      keyCount.get(key)!==1||isinCount.get(row.isin)!==1||tokenCount.get(row.instrumentToken)!==1){
      unresolved.push({row,reason:row.reviewReason||'Ownership or acquisition cost needs review.',scope:'broker'});
      continue;
    }
    const holding={symbol:row.symbol,exchange:row.exchange,quantity:decimal(quantity),
      avgPrice:decimal(price),brokerAvgPrice:brokerPrice(row.averagePrice).canonical,isin:row.isin,instrumentToken:row.instrumentToken,source:'broker',...(pending?{settlementPending:row.t1Quantity}:{})};
    zerodha.push(holding);
    const matches=manual.filter(item=>matchManual(item,row));
    if(!matches.length){combined.push(holding);continue;}
    if(matches.length!==1||manualMatchCounts.get(matches[0])!==1||
       (matches[0].isin&&matches[0].isin!==row.isin)){
      unresolved.push({row,reason:'Ambiguous ownership mapping. Review or remove the overlapping saved record.',scope:'combined'});
      continue;
    }
    const existing=matches[0],reviewKey=ownershipReviewKey(existing,row);
    const decision=Object.hasOwn(decisions,reviewKey)?decisions[reviewKey]:null;
    const crossExchange=instrumentKey(existing)!==key;
    overlaps.push({row,existing,reviewKey,decision,crossExchange});
    if(decision==='same'){
      combined[combined.indexOf(existing)]=holding;
    }else if(decision==='separate'&&crossExchange){
      // Explicitly separate investments: preserve each exchange and its cost.
      // Never attach a broker mark to the manual instrument.
      if(existing.isin&&existing.isin===holding.isin){unresolved.push({row,reason:'Same ISIN across exchanges; separate valuation needs instrument reconciliation.',scope:'combined'});continue;}
      combined.push(holding);
    }else if(decision==='separate'){
      const q=units(existing.quantity),p=units(existing.avgPrice);
      if(q===null||p===null){unresolved.push({row,reason:'Saved acquisition cost needs review.',scope:'combined'});continue;}
      const total=q+quantity,combinedCost=q*p+cost;
      const average=(combinedCost+total/2n)/total;
      if(units(decimal(total))===null||units(decimal(average))===null){
        unresolved.push({row,reason:'Separate ownership exceeds the supported quantity or price limit.',scope:'combined'});
        continue;
      }
      combined[combined.indexOf(existing)]={...holding,quantity:decimal(total),avgPrice:decimal(average),source:'combined',
        ownershipLots:[{quantity:existing.quantity,avgPrice:existing.avgPrice},{quantity:holding.quantity,avgPrice:holding.avgPrice,brokerAvgPrice:holding.brokerAvgPrice}]};
    }else unresolved.push({row,reason:crossExchange?'Confirm whether the saved and broker exchange listings represent the same shares.':'Confirm whether saved and broker shares are the same or separate.',scope:'combined'});
  }
  return {manual,zerodha,combined,unresolved,overlaps,
    complete:{manual:validSaved,zerodha:!unresolved.some(item=>item.scope==='broker')&&summarizePortfolio(zerodha,[]).available,
      combined:validSaved&&!unresolved.length&&summarizePortfolio(combined,[]).available}};
}

// An independent broker-mark view, never a dated market valuation or a
// combined-portfolio total. Valid delivery rows only, with explicit coverage.
export function reportedBrokerValuation(ownership,rows,confirmed){
  if(!ownership||!Array.isArray(rows)||!rows.length||!confirmed)return null;
  const reports=new Map(rows.map(row=>[instrumentKey(row),row]));
  let value=0n,cost=0n,covered=0;
  for(const holding of ownership.zerodha){
    const row=reports.get(instrumentKey(holding));
    if(!row||row.isin!==holding.isin||row.instrumentToken!==holding.instrumentToken)continue;
    const q=units(holding.quantity),mark=brokerCost(q,row.lastPrice),basis=brokerCost(q,holding.brokerAvgPrice);
    if(mark===null||basis===null)continue;
    value+=mark;cost+=basis;covered++;
  }
  const complete=ownership.complete.zerodha&&covered===rows.length;
  return {value:covered?value:null,profit:complete?value-cost:null,covered,total:rows.length,complete};
}
