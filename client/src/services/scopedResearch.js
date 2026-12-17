import {readAccountWatchlist} from './accountWatchlist';
import {readScopedHoldings} from './scopedHoldings';
import {accountApi} from '../account/api';
import {readBrowserProfile} from './browserWorkspace';
import {isSampleProfile} from './sampleProfiles';
import {buildToday} from '../account/todayBriefModel';
import {buildPulse,pct} from '../account/marketPulseMath';
import {units,expandHistory,instrumentKey} from '../account/portfolioCostMath';
import {buildAttention} from '../account/attentionRules';

export function scopedResearchModel(workspace,options={}){
  const {holdings,watchlist,market=null}=workspace;
  const brief=buildToday(holdings,watchlist,options);
  if(!brief.available)throw new Error('Saved research universe unavailable');
  const pulse=buildPulse(holdings,brief,market,options);
  return {holdings,watchlist,brief,pulse,ownershipComplete:options.complete!==false,attention:buildAttention(pulse),market};
}
export async function readWorkspace({subject,mode,signal}){
  if(mode==='browser')return readBrowserProfile(subject);
  if(mode==='account')return accountApi.workspace(subject,signal);
  const [holdings,list]=await Promise.all([
    readScopedHoldings(subject,signal,mode),readAccountWatchlist(subject,signal,mode)
  ]);
  return {holdings,watchlist:list.symbols.map(symbol=>({symbol}))};
}

// Public reads stay credential-free and independent of private storage. Only
// when the server explicitly enables symbol research do we send instrument IDs
// for this computation (never quantities, costs, profile IDs or credentials).
export async function readScopedResearch(context,brokerSymbols=[]){
  const sample=context.mode==='browser'&&isSampleProfile(context.subject);
  const request={signal:context.signal,credentials:'omit',redirect:'error',cache:'no-store'};
  const [saved,response]=await Promise.all([readWorkspace(context),
    fetch(sample?'/api/account/sample-observations':'/api/account/observations',request).then(async r=>({
      shared:r.ok?await r.json():null,access:r.headers?.get?.('X-EquitySaar-Symbol-Research'),
      status:r.ok?'available':'provider_unavailable'
    })).catch(()=>({shared:null,access:null,status:'provider_unavailable'}))]);
  const wanted=new Set([...saved.holdings,...saved.watchlist].map(row=>row.symbol));
  // Saved rows have priority. Shared access stays inside the fixed published
  // universe. Broker identifiers are only requested on the personal route.
  const requested=new Set(wanted);
  const deferred=new Set();
  if(!sample&&response.access==='personal'){
    for(const symbol of brokerSymbols){
      if(requested.has(symbol))continue;
      if(requested.size>=125)deferred.add(symbol);
      else requested.add(symbol);
    }
  }
  for(const symbol of brokerSymbols)wanted.add(symbol);
  let shared=sample&&response.shared?.synthetic!==true?null:response.shared;
  let marketStatus=shared?'available':response.status==='available'?'approval_required':response.status;
  if(!sample&&['personal','shared'].includes(response.access)&&(!shared||shared.source==='Yahoo Finance daily')){
    const symbols=[...requested].filter(symbol=>/^[A-Z0-9&-]{1,20}$/.test(symbol)).sort().slice(0,125);
    if(symbols.length)try{
      const r=await fetch('/api/account/observations/symbols?symbols='+encodeURIComponent(symbols.join(',')),
        {...request,headers:{'X-EquitySaar-Research':'daily'}});
      if(r.ok){shared=await r.json();marketStatus=shared?'available':'provider_unavailable';}
      else marketStatus='provider_unavailable';
    }catch{marketStatus='provider_unavailable';}
  }
  context.signal?.throwIfAborted();
  const source=shared;
  const events=source?.events;
  const market=source?{...source,stocks:source.stocks.filter(row=>wanted.has(row.symbol)).map(row=>expandHistory(row,source.intervals)),
    events:events?{...events,items:events.items.filter(row=>wanted.has(row.symbol)),
      coveredSymbols:events.coveredSymbols.filter(symbol=>wanted.has(symbol))}:null}:null;
  return {...scopedResearchModel({...saved,market}),universe:shared?.stocks||[],marketStatus,deferred:[...deferred],researchAccess:response.access};
}

const observationSymbol=row=>{
  const key=instrumentKey(row);
  return key?.startsWith('NSE:')?row.symbol:key;
};
export function watchEvidence(model,item){
  const market=model?.market;
  const matches=stock=>observationSymbol(stock)===item.symbol;
  const current=market?.stocks.filter(matches)??[];
  const history=current.length?[]:market?.historicalStocks?.filter(matches)??[];
  const [row]=current,[historical]=history;
  if(current.length>1||history.length>1||((row||historical)&&units((row||historical).close)===null))
    return {...item,pending:true,status:'failed'};
  const observation=row||historical;
  const status=market?.requestedStatus?.[item.symbol];
  if(!observation&&model?.deferred?.includes(item.symbol))return {...item,pending:true,status:'capacity'};
  if(!observation)return {...item,pending:true,status:status==='invalid'?'invalid':status==='failed'||model?.marketStatus==='provider_unavailable'?'failed':status==='pending'?'pending':'unavailable'};
  const close=units(row?.close);
  const previous=units(row?.comparable===true?row.previousClose:row?.observedPreviousClose);
  const move=market.stale===false&&!historical&&close!==null&&previous!==null?pct(close-previous,previous):null;
  return {...item,...observation.evidence,pending:false,status:historical||market.stale!==false?'failed':'available',
    summary:observation.evidence?.summary||'Supplied close ₹'+observation.close,
    sector:observation.sector,price:Number(observation.close),candleDate:historical?.session||market.session,source:market.source,
    changePct:move,observed:move!==null&&row.comparable!==true};
}

export function scanObservations(model,rule){
  const {pulse,attention}=model;
  const volume=rule==='volume';
  if(!volume&&rule!=='price')throw new Error('Unsupported observation rule');
  const evaluated=volume?attention.volumeCovered:pulse.covered;
  const rows=attention.items.filter(row=>volume?row.volumeMove:row.priceMove);
  return {rows,evaluated,total:pulse.total,complete:model.ownershipComplete!==false&&pulse.available&&pulse.total>0&&evaluated===pulse.total};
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
  const rows=filters.all?model.universe.map(observationSymbol).filter(Boolean).map(symbol=>selected.get(symbol)||{symbol,discovery:true}):brief.rows;
  const universe=rows.filter(row=>!symbol||row.symbol===symbol);
  const stocks=filters.all?model.universe:market?.stocks;
  const observations=new Map((market?.stale===false&&Array.isArray(stocks)?stocks:[]).map(row=>[observationSymbol(row),row]).filter(([key])=>key!==null));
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
export function sectorSnapshots(market){
  return (market?.sectorSnapshots||[]).filter(row=>Object.hasOwn(SECTOR_LABELS,row.symbol)&&Number.isFinite(row.change)&&Number.isFinite(Date.parse(row.asOf))).map(row=>({...row,label:SECTOR_LABELS[row.symbol]}));
}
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
