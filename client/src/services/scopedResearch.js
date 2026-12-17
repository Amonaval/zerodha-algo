import {readAccountWatchlist} from './accountWatchlist';
import {readScopedHoldings} from './scopedHoldings';
import {accountApi} from '../account/api';
import {readBrowserProfile} from './browserWorkspace';
import {buildToday} from '../account/todayBriefModel';
import {buildPulse,pct} from '../account/marketPulseMath';
import {units,expandHistory} from '../account/portfolioCostMath';
import {buildAttention} from '../account/attentionRules';

export function scopedResearchModel(workspace){
  const {holdings,watchlist,market=null}=workspace;
  const brief=buildToday(holdings,watchlist);
  if(!brief.available)throw new Error('Saved research universe unavailable');
  const pulse=buildPulse(holdings,brief,market);
  return {holdings,watchlist,brief,pulse,attention:buildAttention(pulse),market};
}
export async function readWorkspace({subject,mode,signal}){
  if(mode==='browser')return readBrowserProfile(subject);
  if(mode==='account')return accountApi.workspace(subject,signal);
  const [holdings,list]=await Promise.all([
    readScopedHoldings(subject,signal,mode),readAccountWatchlist(subject,signal,mode)
  ]);
  return {holdings,watchlist:list.symbols.map(symbol=>({symbol}))};
}

// This request is independent of the workspace. No holding, cost, watchlist
// or profile credential leaves the browser to obtain observations.
export async function readScopedResearch(context){
  const [saved,shared]=await Promise.all([readWorkspace(context),
    fetch('/api/account/observations',{signal:context.signal,credentials:'omit',redirect:'error'})
      .then(r=>r.ok?r.json():null).catch(()=>null)]);
  const wanted=new Set([...saved.holdings,...saved.watchlist].map(row=>row.symbol));
  const source=shared;
  const events=source?.events;
  const market=source?{...source,stocks:source.stocks.filter(row=>wanted.has(row.symbol)).map(row=>expandHistory(row,source.intervals)),
    events:events?{...events,items:events.items.filter(row=>wanted.has(row.symbol)),
      coveredSymbols:events.coveredSymbols.filter(symbol=>wanted.has(symbol))}:null}:null;
  return {...scopedResearchModel({...saved,market}),universe:shared?.stocks||[]};
}

export function watchEvidence(model,item){
  const row=model?.market?.stocks.find(stock=>stock.symbol===item.symbol);
  if(!row)return {...item,pending:true,status:'unavailable'};
  const {market,pulse}=model;
  return {...item,...row.evidence,pending:false,status:market.stale?'failed':'available',
    summary:row.evidence?.summary||'Supplied close ₹'+row.close,
    sector:row.sector,price:Number(row.close),candleDate:market.session,source:market.source,
    changePct:pulse.rows.find(stock=>stock.symbol===row.symbol)?.changePct??null};
}

export function scanObservations(model,rule){
  const {pulse,attention}=model;
  const volume=rule==='volume';
  if(!volume&&rule!=='price')throw new Error('Unsupported observation rule');
  const evaluated=volume?attention.volumeCovered:pulse.covered;
  const rows=attention.items.filter(row=>volume?row.volumeMove:row.priceMove);
  return {rows,evaluated,total:pulse.total,complete:pulse.available&&pulse.total>0&&evaluated===pulse.total};
}

export function filterObservedStocks(model,filters){
  const priceMin=filters.priceMin===''?null:units(filters.priceMin);
  const priceMax=filters.priceMax===''?null:units(filters.priceMax);
  const volumeMin=filters.volumeMin===''?null:filters.volumeMin;
  if((filters.priceMin!==''&&priceMin===null)||(filters.priceMax!==''&&priceMax===null)||(priceMin!==null&&priceMax!==null&&priceMin>priceMax)||(volumeMin!==null&&(!/^(0|[1-9]\d{0,12})$/.test(volumeMin)||!Number.isSafeInteger(Number(volumeMin)))))throw new Error('Invalid filter bounds');
  const {pulse,brief,market}=model;
  const symbol=filters.symbol.trim().toUpperCase();
  if(symbol&&!/^[A-Z0-9&-]{1,20}$/.test(symbol))throw new Error('Invalid stock symbol');
  const rsiBounds=[filters.rsiMin,filters.rsiMax].map(value=>{
    if(!value)return null;
    if(!/^\d{1,3}([.]\d{1,2})?$/.test(value)||Number(value)>100)throw Error('Invalid RSI');
    return Number(value);
  });
  const [low,high]=rsiBounds;
  if(low!==null&&high!==null&&low>high)throw Error('Invalid RSI range');
  const selected=new Map(brief.rows.map(row=>[row.symbol,row]));
  const rows=filters.all?model.universe.map(({symbol})=>selected.get(symbol)||{symbol,discovery:true}):brief.rows;
  const universe=rows.filter(row=>!symbol||row.symbol===symbol);
  const stocks=filters.all?model.universe:market?.stocks;
  const observations=new Map((market?.stale===false&&Array.isArray(stocks)?stocks:[]).map(row=>[row.symbol,row]));
  const comparisons=new Map(pulse.rows.map(row=>[row.symbol,row]));
  const matches=[];
  let evaluated=0;
  for(const row of universe){
    const raw=observations.get(row.symbol);
    const close=units(raw?.close);
    if(close===null)continue;
    const volume=Number.isSafeInteger(raw.volume)&&raw.volume>=0?raw.volume:null;
    if(volumeMin!==null&&volume===null)continue;
    const rsi=raw.evidence?.technicals?.rsi;
    if((low!==null||high!==null)&&!Number.isFinite(rsi))continue;
    evaluated++;
    if((low!==null&&rsi<low)||(high!==null&&rsi>high))continue;
    if(priceMin!==null&&close<priceMin)continue;
    if(priceMax!==null&&close>priceMax)continue;
    if(volumeMin!==null&&volume<Number(volumeMin))continue;
    const previous=raw.comparable?units(raw.previousClose):null;
    matches.push({...row,close,volume,rsi,changePct:comparisons.get(row.symbol)?.changePct??(previous?pct(close-previous,previous):null)});
  }
  return {rows:matches.sort((a,b)=>a.symbol.localeCompare(b.symbol)),evaluated,total:universe.length,complete:universe.length>0&&evaluated===universe.length};
}

export const SECTOR_LABELS=Object.freeze({NIFTYBANK:'Bank',NIFTYIT:'IT',NIFTYAUTO:'Auto',NIFTYPHARMA:'Pharma',NIFTYFMCG:'FMCG',NIFTYMETAL:'Metal',NIFTYREALTY:'Realty',NIFTYMEDIA:'Media',NIFTYPSUBANK:'PSU Bank',NIFTYPRIVATEBANK:'Private Bank',NIFTYHEALTHCARE:'Healthcare',NIFTYCONSUMERDURABLES:'Consumer Durables',NIFTYOILANDGAS:'Oil & Gas',NIFTYFINANCIALSERVICES:'Financial Services'});
export function sectorObservations(market){
  if(!market||market.stale!==false||!Array.isArray(market.sectors))return {rows:[],covered:0,total:0};
  const seen=new Set(),rows=[];
  for(const row of market.sectors){
    if(!Object.hasOwn(SECTOR_LABELS,row?.symbol)||seen.has(row.symbol))throw new Error('Invalid sector observations');
    seen.add(row.symbol);
    const close=units(row.close),previous=units(row.previousClose);
    const change=close!==null&&previous!==null&&row.comparable===true?pct(close-previous,previous):null;
    rows.push({symbol:row.symbol,label:SECTOR_LABELS[row.symbol],change});
  }
  return {rows,covered:rows.filter(row=>row.change!==null).length,total:rows.length};
}
