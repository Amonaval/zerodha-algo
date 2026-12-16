import {accountApi} from '../account/api';
import {readBrowserProfile} from './browserWorkspace';
import {buildToday} from '../account/todayBriefModel';
import {buildPulse,pct} from '../account/marketPulseMath';
import {units} from '../account/portfolioCostMath';
import {buildAttention} from '../account/attentionRules';

export function scopedResearchModel(workspace){
  const {holdings,watchlist,market=null}=workspace;
  const brief=buildToday(holdings,watchlist);
  if(!brief.available)throw new Error('Saved research universe unavailable');
  const pulse=buildPulse(holdings,brief,market);
  return {holdings,watchlist,brief,pulse,attention:buildAttention(pulse),market};
}
export async function readScopedResearch({subject,mode,signal}){
  if(mode==='browser'){
    const profile=await readBrowserProfile(subject);
    return scopedResearchModel({holdings:profile.holdings,watchlist:profile.watchlist});
  }
  if(mode!=='account')throw new Error('Invalid research scope');
  return scopedResearchModel(await accountApi.workspace(subject,signal));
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
  const universe=brief.rows.filter(row=>!symbol||row.symbol===symbol);
  const observations=new Map((market?.stale===false&&Array.isArray(market.stocks)?market.stocks:[]).map(row=>[row.symbol,row]));
  const comparisons=new Map(pulse.rows.map(row=>[row.symbol,row]));
  const matches=[];
  let evaluated=0;
  for(const row of universe){
    const raw=observations.get(row.symbol);
    const close=units(raw?.close);
    if(close===null)continue;
    const volume=Number.isSafeInteger(raw.volume)&&raw.volume>=0?raw.volume:null;
    if(volumeMin!==null&&volume===null)continue;
    evaluated++;
    if(priceMin!==null&&close<priceMin)continue;
    if(priceMax!==null&&close>priceMax)continue;
    if(volumeMin!==null&&volume<Number(volumeMin))continue;
    matches.push({...row,close,volume,changePct:comparisons.get(row.symbol)?.changePct??null});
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
