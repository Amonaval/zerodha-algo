import { units, rupees, closeReturn, percentChange } from './portfolioCostMath.js';
const signed=(value,format)=>value<0n?'−'+format(-value):value>0n?'+'+format(value):format(0n);
export const signedMoney=value=>signed(value,rupees);
export const pct=percentChange;
export const signedPct=value=>value===null?'—':(value>0?'+':'')+value.toFixed(2)+'%';
export function buildPulse(holdings,brief,market){
  const empty={available:false,covered:0,total:brief.available?brief.uniqueCount:0,contributions:[],rows:[],volumeRows:[],indices:[],ownedCovered:0,ownedTotal:Array.isArray(holdings)?holdings.length:0,change:null,value:null,returnPct:null,benchmarkGap:null};
  if(!brief.available||!market||!Array.isArray(market.stocks)||!Array.isArray(market.indices)||market.stale!==false)return empty;
  for(const rows of [holdings,market.stocks,market.indices]){
    if(new Set(rows.map(row=>row.symbol)).size!==rows.length)return empty;
  }
  const observations=new Map(market.stocks.map(row=>[row.symbol,row]));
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
  let value=0n,prior=0n,ownedCovered=0;
  for(const holding of holdings){
    const row=rows.find(x=>x.symbol===holding.symbol),q=units(holding.quantity);
    if(!row||q===null)continue;
    value+=q*row.close;prior+=q*row.previous;ownedCovered++;
  }
  const complete=holdings.length>0&&ownedCovered===holdings.length;
  const indices=market.indices.flatMap(row=>{const values=parse(row);return values?[{symbol:row.symbol,...values}]:[];});
  const contributions=holdings.flatMap(holding=>{
    const row=rows.find(x=>x.symbol===holding.symbol),q=units(holding.quantity);
    return row&&q!==null?[{symbol:holding.symbol,change:q*(row.close-row.previous)}]:[];
  }).sort((a,b)=>a.change===b.change?a.symbol.localeCompare(b.symbol):a.change>b.change?-1:1);
  // A fixed basket has no external flows by construction.
  const returnPct=complete?closeReturn(prior,value,0n,0n):null;
  const benchmark=indices.find(row=>row.symbol==='NIFTY50');
  return {available:true,contributions,covered:rows.length,total:brief.uniqueCount,rows,volumeRows,indices,ownedCovered,ownedTotal:holdings.length,
    value:complete?value:null,change:complete?value-prior:null,returnPct,
    benchmarkGap:returnPct!==null&&benchmark?
      pct(value*benchmark.previous-prior*benchmark.close,prior*benchmark.previous):null};
}
