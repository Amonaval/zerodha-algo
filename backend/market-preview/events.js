'use strict';
const SYMBOL=/^[A-Z0-9&-]{1,20}$/;
const types=new Set(['filing','results','board_meeting','corporate_action']);
const domains=new Set(['nseindia.com','www.nseindia.com','nsearchives.nseindia.com','archives.nseindia.com','bseindia.com','www.bseindia.com']);
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const days=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
function safeLink(value){
  if(typeof value!=='string'||value.length>1200)return null;
  try {
    const url=new URL(value);
    return url.protocol==='https:'&&domains.has(url.hostname)&&!url.username&&!url.password&&!url.port?url.href:null;
  } catch{return null;}
}
function validateEvents(raw,{synthetic,referenceDate}){
  if(raw===undefined||raw===null)return null;
  if(!raw||!date(raw.reviewedThrough)||raw.reviewedThrough>referenceDate||!Array.isArray(raw.coveredSymbols)||raw.coveredSymbols.length>5000||!Array.isArray(raw.items)||raw.items.length>2500)return null;
  const covered=new Set(raw.coveredSymbols);
  if(covered.size!==raw.coveredSymbols.length||raw.coveredSymbols.some(s=>typeof s!=='string'||!SYMBOL.test(s)))return null;
  const items=[],seen=new Set();
  for(const row of raw.items){
    if(!row||!covered.has(row.symbol)||!types.has(row.type)||!date(row.publishedDate)||row.publishedDate>raw.reviewedThrough||
       !date(row.eventDate)||typeof row.title!=='string'||row.title.trim()!==row.title||!row.title||row.title.length>160||/[\x00-\x1f\x7f]/.test(row.title))return null;
    const url=synthetic?null:safeLink(row.url);
    if(!synthetic&&!url)return null;
    const key=JSON.stringify([row.symbol,row.type,row.eventDate,row.publishedDate,row.title,url]);
    if(seen.has(key))return null;
    seen.add(key);
    // Recent filings or upcoming scheduled events only, relative to device/server IST date.
    if(days(referenceDate,row.publishedDate)>7&&days(row.eventDate,referenceDate)<0)continue;
    if(days(row.eventDate,referenceDate)>14||days(referenceDate,row.eventDate)>7)continue;
    items.push({symbol:row.symbol,type:row.type,title:row.title,publishedDate:row.publishedDate,eventDate:row.eventDate,url});
  }
  return {reviewedThrough:raw.reviewedThrough,stale:days(referenceDate,raw.reviewedThrough)>1,coveredSymbols:[...covered],items};
}
function projectEvents(events,wanted){
  if(!events)return null;
  return {...events,coveredSymbols:events.coveredSymbols.filter(s=>wanted.has(s)),items:events.items.filter(row=>wanted.has(row.symbol))};
}
module.exports={validateEvents,projectEvents,safeLink};
