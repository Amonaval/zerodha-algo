import { units, rupees, closeReturn, percentChange, instrumentKey } from './portfolioCostMath.js';
const signed=(value,format)=>value<0n?'−'+format(-value):value>0n?'+'+format(value):format(0n);
export const signedMoney=value=>signed(value,rupees);
export const pct=percentChange;
export const signedPct=value=>value===null?'—':(value>0?'+':'')+value.toFixed(2)+'%';
export function buildPulse(holdings,brief,market,{complete:ownershipComplete=true}={}){
  const empty={available:false,covered:0,total:brief.available?brief.uniqueCount:0,contributions:[],rows:[],volumeRows:[],indices:[],ownedCovered:0,ownedTotal:Array.isArray(holdings)?holdings.length:0,change:null,value:null,returnPct:null,benchmarkGap:null,observedChange:null,observedPct:null,observedOwnedCovered:0,coveredObservedChange:null,coveredObservedPct:null,observedContributions:[]};
  if(!brief.available||!market||!Array.isArray(market.stocks)||!Array.isArray(market.indices)||market.stale!==false)return empty;
  const label=row=>row.exchange==='BSE'?'BSE:'+row.symbol:row.symbol;
  for(const rows of [holdings,market.stocks]){
    const keys=rows.map(instrumentKey);
    if(keys.includes(null)||new Set(keys).size!==keys.length)return empty;
  }
  if(new Set(market.indices.map(row=>row.symbol)).size!==market.indices.length)return empty;
  const observations=new Map(market.stocks.map(row=>[label(row),row]));
  const parse=row=>{
    const close=units(row?.close),previous=units(row?.previousClose);
    if(close===null||previous===null||row.comparable!==true)return null;
    return {close,previous,changePct:pct(close-previous,previous)};
  };
  const rows=brief.rows.flatMap(row=>{
    const observation=observations.get(row.symbol),values=parse(observation);
    return values?[{...row,...values,volume:observation.volume,averageVolume20:observation.averageVolume20}]:[];
  });
  const volumeRows=brief.rows.flatMap(row=>{
    const observation=observations.get(row.symbol),close=units(observation?.close);
    return close===null?[]:[{...row,close,previous:null,changePct:null,volume:observation.volume,averageVolume20:observation.averageVolume20}];
  });
  let value=0n,prior=0n,ownedCovered=0,observedValue=0n,observedPrior=0n,observedOwnedCovered=0;
  const comparable=new Map(rows.map(row=>[row.symbol,row]));
  const observedContributions=[];
  for(const holding of holdings){
    const symbol=label(holding),row=comparable.get(symbol),q=units(holding.quantity);
    if(q===null)continue;
    if(row){value+=q*row.close;prior+=q*row.previous;ownedCovered++;}
    const raw=observations.get(symbol),close=units(raw?.close);
    const previous=units(raw?.comparable===true?raw.previousClose:raw?.observedPreviousClose);
    if(close!==null&&previous!==null){
      observedValue+=q*close;observedPrior+=q*previous;observedOwnedCovered++;
      observedContributions.push({key:instrumentKey(holding),symbol:holding.symbol,exchange:holding.exchange,impact:q*(close-previous),change:pct(close-previous,previous)});
    }
  }
  const complete=ownershipComplete&&holdings.length>0&&ownedCovered===holdings.length;
  const observedComplete=ownershipComplete&&holdings.length>0&&observedOwnedCovered===holdings.length;
  const indices=market.indices.flatMap(row=>{const values=parse(row);return values?[{symbol:row.symbol,...values}]:[];});
  const contributions=holdings.flatMap(holding=>{
    const row=comparable.get(label(holding)),q=units(holding.quantity);
    return row&&q!==null?[{symbol:label(holding),change:q*(row.close-row.previous)}]:[];
  }).sort((a,b)=>a.change===b.change?a.symbol.localeCompare(b.symbol):a.change>b.change?-1:1);
  // A fixed basket has no external flows by construction.
  const returnPct=complete?closeReturn(prior,value,0n,0n):null;
  const benchmark=indices.find(row=>row.symbol==='NIFTY50');
  return {available:true,contributions,covered:rows.length,total:brief.uniqueCount,rows,volumeRows,indices,ownedCovered,ownedTotal:holdings.length,
    value:complete?value:null,change:complete?value-prior:null,returnPct,
    observedChange:observedComplete?observedValue-observedPrior:null,
    observedPct:observedComplete?pct(observedValue-observedPrior,observedPrior):null,observedOwnedCovered,
    coveredObservedChange:observedOwnedCovered?observedValue-observedPrior:null,
    coveredObservedPct:observedOwnedCovered?pct(observedValue-observedPrior,observedPrior):null,
    observedContributions,
    benchmarkGap:returnPct!==null&&benchmark?
      pct(value*benchmark.previous-prior*benchmark.close,prior*benchmark.previous):null};
}
