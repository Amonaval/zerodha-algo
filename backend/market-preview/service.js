'use strict';
// Approved operator-supplied EOD observations only. No network, legacy profiles or broker tokens.
const fs=require('node:fs/promises');
const {validateEvents,projectEvents}=require('./events');
const {expectedClose,previousSession,cutoff}=require('../utils/today-coverage');
const MAX_BYTES=2*1024*1024;
const SYMBOL=/^[A-Z0-9&-]{1,20}$/;
const INDEXES=new Set(['NIFTY50','NIFTYMIDCAP100','NIFTYSMALLCAP100']);
const SECTORS=new Set(['NIFTYBANK','NIFTYIT','NIFTYAUTO','NIFTYPHARMA','NIFTYFMCG','NIFTYMETAL','NIFTYREALTY','NIFTYMEDIA','NIFTYPSUBANK','NIFTYPRIVATEBANK','NIFTYHEALTHCARE','NIFTYCONSUMERDURABLES','NIFTYOILANDGAS','NIFTYFINANCIALSERVICES']);
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const price=v=>typeof v==='string'&&/^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/.test(v)&&Number(v)>0&&Number(v)<=100000000;
const istDate=now=>new Date(now+19800000).toISOString().slice(0,10);
function validateSnapshot(raw,{synthetic=false,now=Date.now(),calendar}={}){
  if(!raw||raw.synthetic!==synthetic||typeof raw.source!=='string'||!/^[A-Za-z0-9 ._-]{1,80}$/.test(raw.source)||
    !validDate(raw.session)||!validDate(raw.previousSession)||raw.previousSession>=raw.session||raw.session>istDate(now)||
    !validDate(raw.expectedSession)||raw.expectedSession<raw.session||raw.expectedSession>istDate(now)||
    !Array.isArray(raw.stocks)||raw.stocks.length>500||!Array.isArray(raw.indices)||raw.indices.length>3||(raw.sectors!==undefined&&(!Array.isArray(raw.sectors)||raw.sectors.length>SECTORS.size)))throw new Error('invalid snapshot');
  const expected=expectedClose(now,calendar);
  if(!cutoff(raw.session,calendar)||(!synthetic&&raw.session>expected))throw Error('incomplete close');
  const consecutive=previousSession(raw.session,calendar)===raw.previousSession;
  if(raw.observedAt!==undefined&&
    (typeof raw.observedAt!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(raw.observedAt)||
     !validDate(raw.observedAt.slice(0,10))||!Number.isFinite(Date.parse(raw.observedAt))||Date.parse(raw.observedAt)>now||
     expectedClose(Date.parse(raw.observedAt),calendar)!==raw.session))throw Error('invalid observation time');
  const events=validateEvents(raw.events,{synthetic,referenceDate:istDate(now)});
  const actions=new Set(events?.items.filter(row=>row.type==='corporate_action'&&
    row.eventDate>raw.previousSession&&row.eventDate<=raw.session).map(row=>row.symbol));
  const reviewed=new Set(events?.coveredSymbols);
  const sanitize=(rows,validKey,stock=false)=>{
    const seen=new Set();
    return rows.map(row=>{
      if(!row||!validKey(row.symbol)||seen.has(row.symbol)||!price(row.close)||
        (row.previousClose!==null&&!price(row.previousClose))||typeof row.comparable!=='boolean')throw new Error('invalid observation');
      seen.add(row.symbol);
      const volume=Number.isSafeInteger(row.volume)&&row.volume>=0?row.volume:null;
      const averageVolume20=Number.isSafeInteger(row.averageVolume20)&&row.averageVolume20>0?row.averageVolume20:null;
      const uncertain=stock&&(!synthetic||raw.events!=null)&&(!events||events.reviewedThrough<raw.session||
        events.stale||!reviewed.has(row.symbol));
      const comparable=consecutive&&row.comparable&&row.previousClose!==null&&
        ((!uncertain&&!actions.has(row.symbol))||row.adjustmentsVerified===true);
      const clean={symbol:row.symbol,close:row.close,previousClose:comparable?row.previousClose:null,
        comparable,volume,averageVolume20};
      if(row.adjustmentsVerified===true){
        clean.adjustmentsVerified=true;
        if(row.adjustedHistory!==undefined){
          const history=row.adjustedHistory;
          if(!Array.isArray(history)||history.length<2||history.length>61||
            history.some((r,i)=>!validDate(r?.date)||!cutoff(r.date,calendar)||!price(r.close)||(i>0&&previousSession(r.date,calendar)!==history[i-1].date))||
            history.at(-1).date!==raw.session||history.at(-2).date!==raw.previousSession||
            Number(history.at(-1).close)!==Number(row.close)||
            !comparable||Number(history.at(-2).close)!==Number(row.previousClose))throw Error('invalid adjusted history');
          clean.adjustedHistory=history.map(({date,close})=>({date,close}));
        }
      }
      return clean;
    });
  };
  const stocks=sanitize(raw.stocks,s=>typeof s==='string'&&SYMBOL.test(s),true),indices=sanitize(raw.indices,s=>INDEXES.has(s));
  // Sector indices are shared observations, never inferred from personal holdings.
  const sectors=raw.sectors===undefined?undefined:sanitize(raw.sectors,s=>SECTORS.has(s));
  const stale=raw.session!==raw.expectedSession||(!synthetic&&raw.session!==expected);
  const freshness=!stale?(synthetic?'sample':'fresh'):raw.session===previousSession(expected,calendar)?'delayed':'stale';
  return {synthetic,source:raw.source,session:raw.session,previousSession:raw.previousSession,
    expectedSession:synthetic?raw.expectedSession:expected,stale,freshness,observedAt:raw.observedAt??null,
    calendar:calendar?'Provisional session exceptions':'Assumed NSE weekdays',
    cutoffIST:cutoff(raw.session,calendar),stocks,indices,...(sectors===undefined?{}:{sectors}),events};
}
function project(snapshot,symbols){
  const wanted=new Set(symbols);
  return {...snapshot,stocks:snapshot.stocks.filter(row=>wanted.has(row.symbol)),events:projectEvents(snapshot.events,wanted)};
}
// Cache the shared approved source, never the requesting user's projection.
function createSharedPreview(load,{clock=Date.now,calendar,refreshMs=60000,failureMs=15000}={}){
  let cached=null,cachedSession=null,nextCheck=0,pending=null,failed=false;
  async function read(symbols,all=false){
    if(!Array.isArray(symbols)||symbols.length>125||symbols.some(s=>typeof s!=='string'||!SYMBOL.test(s)))throw new Error('invalid projection');
    if(clock()>=nextCheck||cachedSession!==expectedClose(clock(),calendar)){
      if(!pending){
        pending=(async()=>{
          try{
            const raw=await load();
            const at=clock();
            cached=validateSnapshot(raw,{now:at,calendar});
            failed=false;nextCheck=at+refreshMs;
          }catch{failed=true;nextCheck=clock()+failureMs;}
        })().finally(()=>{cachedSession=expectedClose(clock(),calendar);pending=null;});
      }
      await pending;
    }
    if(!cached)return null;
    // Only sanitized observations are retained. Fresh hits require no source read or parse.
    const snapshot=failed?{...cached,stale:true,freshness:'failed',expectedSession:cachedSession,events:cached.events?{...cached.events,stale:true}:null,refreshFailed:true}:cached;
    return structuredClone(all?snapshot:project(snapshot,symbols));
  }
  return Object.freeze({read:symbols=>read(symbols),universe:()=>read([],true)});
}
function configureMarketPreview(env){
  if(env.HOSTED_EOD_FILE===undefined&&!env.HOSTED_EOD_APPROVED_ACK)return null;
  if(env.HOSTED_EOD_APPROVED_ACK!=='true'||!env.HOSTED_EOD_FILE||env.NODE_ENV==='production')throw new Error('Approved local EOD file requires explicit rights acknowledgement and non-production mode');
  const file=env.HOSTED_EOD_FILE;
  return createSharedPreview(async()=>{
    let handle;
    try{
      handle=await fs.open(file,'r');
      const info=await handle.stat();
      if(!info.isFile()||info.size>MAX_BYTES||info.size===0)throw new Error('invalid source file');
      const buffer=Buffer.alloc(info.size+1);
      const {bytesRead}=await handle.read(buffer,0,buffer.length,0);
      if(bytesRead!==info.size)throw new Error('source changed during read');
      const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,bytesRead)));
      return raw;
    }finally{if(handle)await handle.close().catch(()=>{});}
  });
}
module.exports={validateSnapshot,project,configureMarketPreview,createSharedPreview};
