'use strict';
const {SECTOR_MAP,dailyUniverse:universe}=require('../config/sector-mapping');
const {expectedClose,previousSession:prior,cutoff}=require('../utils/today-coverage');
const {isDemoMode,getDataModeGeneration}=require('../config/kite.config');
const snapshot=require('./snapshot.service');
const {diffEntry}=require('./today.service');
const Scanner=require('./scanner.service');
const scanner=new Scanner(null);
const {captureDataMode,assertDataMode}=require('../utils/data-mode');

// Only this fixed, public list may be projected from the snapshot store.
// Never serialize the union of users' watchlists, failures or broker quotes.

function derive(market) {
  if(!market)return null;
  const stocks=market.stocks.map(row=>{
    const sector=SECTOR_MAP[row.symbol]||'Unknown';
    if(row.evidence)return {...row,sector};
    const comparison=row.comparable?'Prior comparable close ₹'+row.previousClose+'.':'No comparable prior close.';
    const {adjustedHistory,...observation}=row;
    const returnHistory=adjustedHistory&&require('../utils/portfolio-returns').datedReturns(
      adjustedHistory.map(({date,close})=>({date,close:Number(close)})));
    return {...observation,sector,evidence:{returnHistory,summary:'Close ₹'+row.close+'. '+comparison,signals:[],events:[]}};
  });
  const scans=scanner.getTemplates().map(({id,name,conditions})=>{
    let evaluated=0;
    const matches=[];
    if(!market.stale)for(const row of stocks){
      const stock={price:Number(row.close),volume:row.volume??undefined};
      const indicators={...row.evidence.technicals,stochrsi:row.evidence.technicals?.stochRsi,volumeAvg:row.averageVolume20};
      if(conditions.some(c=>!Number.isFinite(scanner._resolve(c.indicator,stock,indicators))))continue;
      evaluated++;
      if(scanner._checkConditions(conditions,stock,indicators))matches.push(row.symbol);
    }
    return {id,name,evaluated,matches};
  });
  const groups=market.stale?{}:require('./heatmap.service').dailyGroups(stocks);
  if(market.brief){
    const computed=require('./morning-brief.service').dailyBrief(market.brief,stocks,scans,groups);
    market.brief=market.synthetic||Object.keys(groups).length?computed:{...market.brief,
      topOpportunities:computed.topOpportunities,scanSummary:computed.scanSummary,noSetup:computed.noSetup};
  }
  const coverage={covered:stocks.length,total:stocks.length,...market.coverage,
    comparable:stocks.filter(row=>row.comparable).length,
    histories:stocks.filter(row=>row.evidence.returnHistory?.length).length,
    indices:market.indices.length,volumes:stocks.filter(row=>row.volume!=null).length};
  return {...market,stocks,scans,groups,coverage,calculationVersion:3,currency:'INR',
    entitlement:market.entitlement||(market.synthetic?'sample':'operator-shared')};
}
function dailyBundle(entries, demo, failures=[], total=universe.length) {
  const expected=expectedClose();
  const valid=entries.filter(row=>Number.isFinite(row.price)&&row.price>0&&
    (demo||row.candleDate<=expected&&cutoff(row.candleDate)));
  const failed=new Set([...failures,...valid.filter(row=>row.failed).map(row=>row.symbol)]);
  const healthy=valid.filter(row=>!failed.has(row.symbol));
  const latest=(healthy.length?healthy:valid).map(row=>row.candleDate).sort().at(-1);
  if(!latest)return null;
  const current=(healthy.length?healthy:valid).filter(row=>row.candleDate===latest);
  const previousSession=prior(latest);
  const expectedSession=demo?latest:expected;
  const stale=!healthy.length||latest!==expectedSession;
  const freshness=!healthy.length?'failed':demo?'sample':!stale?'fresh':latest===prior(expected)?'delayed':'stale';
  const fetched=current.map(row=>row.fetchedAt).filter(time=>Number.isFinite(Date.parse(time))).sort();
  const stocks=current.map(row=>{
    const {symbol,price,previousClose,volume,averageVolume20,signals,summary,technicals,
      keyLevels,state,returnHistory,priceHistory}=row;
    const comparable=!stale&&(demo||row.adjustmentsVerified===true)&&row.prevCandleDate===previousSession&&Number.isFinite(previousClose)&&previousClose>0;
    return {symbol,close:String(price),previousClose:comparable?String(previousClose):null,
      observedPreviousClose:!stale&&row.prevCandleDate===previousSession&&Number.isFinite(previousClose)&&previousClose>0?String(previousClose):null,
      comparable,volume,averageVolume20,evidence:{signals,summary,technicals,keyLevels,state,
        generatedAt:row.fetchedAt,returnHistory,priceHistory,events:comparable?diffEntry(row):[]}};
  });
  return {synthetic:demo,source:demo?'Synthetic daily candles':'Yahoo Finance daily',
    session:latest,previousSession,expectedSession,stale,freshness,observedAt:fetched[0]??null,
    cutoffIST:demo?null:cutoff(latest),calendar:demo?'Synthetic sessions':'Assumed NSE weekdays',
    stocks,indices:[],coverage:{covered:stale?0:stocks.length,total,
      failed:failed.size,delayed:healthy.filter(row=>row.candleDate!==expectedSession).length,
      missing:Math.max(0,total-healthy.length-failed.size)}};
}

async function daily(demo) {
  if(demo){
    const results=await Promise.allSettled(universe.map(symbol=>snapshot._fetchEntry(symbol,true)));
    const bundle=dailyBundle(results.filter(r=>r.status==='fulfilled').map(r=>r.value),true);
    if(!bundle)return null;
    bundle.brief=require('./mock.service').getMorningBrief();
    bundle.indices=[{symbol:'NIFTY50',close:'26000',previousClose:'25845',comparable:true},{symbol:'NIFTYBANK',close:'63500',previousClose:'63000',comparable:true}];
    bundle.sectors=[{symbol:'NIFTYIT',close:'104',previousClose:'100',comparable:true},{symbol:'NIFTYBANK',close:'98',previousClose:'100',comparable:true},{symbol:'NIFTYREALTY',close:'102.3',previousClose:'100',comparable:true}];
    bundle.rankings={dataSource:'demo',vix:16.4,opportunities:results.flatMap(r=>r.value?.ranking?[r.value.ranking]:[])
      .sort((a,b)=>b.totalScore-a.totalScore||a.symbol.localeCompare(b.symbol)).slice(0,10)};
    return bundle;
  }
  // Publishing an operator's live snapshot requires explicit distribution rights.
  if(process.env.SHARED_DAILY_APPROVED_ACK!=='true')return null;
  const snap=snapshot.getPublished();
  return dailyBundle(universe.flatMap(symbol=>{
    const row=snap?.symbols?.[symbol];
    return row?.symbol===symbol && row.source==='Yahoo Finance (daily, ~15-min delayed)' &&
      !snap.invalid?.includes(symbol)?[row]:[];
  }),false,universe.filter(symbol=>snap?.failed?.includes(symbol)));
}
// Entitlement is established by the route. Only explicitly requested symbols
// may supplement the independently scheduled fixed projection.
async function readRequestedObservations(symbols,personal=false) {
  const mode=captureDataMode();
  if(mode.demo)throw Error('Real observations are unavailable in demo mode');
  const purpose=personal?'personal':'shared';
  const requested=[...new Set(symbols)].filter(symbol=>personal||universe.includes(symbol));
  const snap=snapshot.getPublished(personal);
  const rows=new Map(universe.flatMap(symbol=>{
    const row=snap?.symbols?.[symbol];
    return row?.symbol===symbol&&row.source==='Yahoo Finance (daily, ~15-min delayed)'&&!snap.invalid?.includes(symbol)?[[symbol,row]]:[];
  }));
  const failures=new Set(universe.filter(symbol=>snap?.failed?.includes(symbol)));
  const provider=require('./free-market-data.service');
  const [results,indexData]=await Promise.all([
    Promise.allSettled(requested.map(symbol=>snapshot._fetchEntry(symbol,false,purpose))),
    provider.getMarketData(purpose).catch(()=>null)
  ]);
  assertDataMode(mode);
  const requestedStatus={};
  for(let i=0;i<requested.length;i++){
    const symbol=requested[i],result=results[i];
    if(result.status==='fulfilled'){
      rows.set(symbol,result.value);
      if(result.value.failed){failures.add(symbol);requestedStatus[symbol]='failed';}
      else {failures.delete(symbol);requestedStatus[symbol]='available';}
    }else if(result.reason?.notFound){
      rows.delete(symbol);failures.delete(symbol);requestedStatus[symbol]='invalid';
    }else if(result.reason?.deferred){
      requestedStatus[symbol]=rows.has(symbol)?'available':'pending';
    }else {
      failures.add(symbol);requestedStatus[symbol]='failed';
    }
  }
  const total=new Set([...universe,...requested]).size;
  const session=expectedClose();
  const bundle=dailyBundle([...rows.values()],false,[...failures],total)||{
    synthetic:false,source:'Yahoo Finance daily',session,previousSession:prior(session),
    expectedSession:session,stale:true,freshness:'failed',observedAt:null,cutoffIST:cutoff(session),
    calendar:'Assumed NSE weekdays',stocks:[],indices:[],
    coverage:{covered:0,total,failed:failures.size,delayed:0,missing:Math.max(0,total-failures.size)}
  };
  bundle.entitlement=personal?'operator-local':'operator-shared';
  bundle.requestedStatus=requestedStatus;
  // Last-good rows outside the current cohort are visible in My Stocks,
  // never used for current portfolio, scanner or heatmap calculations.
  const current=new Set(bundle.stocks.map(row=>row.symbol));
  bundle.historicalStocks=requested.flatMap(symbol=>{
    if(current.has(symbol)||!rows.has(symbol))return [];
    const historical=dailyBundle([rows.get(symbol)],false,failures.has(symbol)?[symbol]:[],1);
    return historical?.stocks.map(row=>({...row,session:historical.session}))||[];
  });
  if(indexData){
    const completed=key=>{
      const row=indexData.observations?.[key];
      if(!row||row.session!==bundle.session||!Number.isFinite(Date.parse(row.asOf))||
         new Date(Date.parse(row.asOf)+19800000).toISOString().slice(11,16)<'15:30')return null;
      return {close:row.price.toFixed(4),previousClose:row.prevClose.toFixed(4),comparable:!bundle.stale};
    };
    const project=mapping=>Object.entries(mapping).flatMap(([key,symbol])=>{
      const row=completed(key);return row?[{symbol,...row}]:[];
    });
    bundle.indices=project({nifty:'NIFTY50',bankNifty:'NIFTYBANK'});
    bundle.sectors=project({bankNifty:'NIFTYBANK',IT:'NIFTYIT',Auto:'NIFTYAUTO',Pharma:'NIFTYPHARMA',
      FMCG:'NIFTYFMCG',Metals:'NIFTYMETAL',Realty:'NIFTYREALTY'});
    // Intraday index snapshots are descriptive only; never enter the aligned portfolio benchmark.
    const quotes=mapping=>Object.entries(mapping).flatMap(([key,symbol])=>{
      const row=indexData.observations?.[key];
      return row&&Number.isFinite(row.changePct)&&Number.isFinite(Date.parse(row.asOf))?
        [{symbol,price:row.price,change:row.changePct,asOf:row.asOf}]:[];
    });
    bundle.indexSnapshots=quotes({nifty:'NIFTY50',bankNifty:'NIFTYBANK',vix:'INDIAVIX'});
    bundle.sectorSnapshots=quotes({bankNifty:'NIFTYBANK',IT:'NIFTYIT',Auto:'NIFTYAUTO',Pharma:'NIFTYPHARMA',FMCG:'NIFTYFMCG',Metals:'NIFTYMETAL',Realty:'NIFTYREALTY',Energy:'NIFTYOILANDGAS'});
    if(indexData.coverage?.covered){
      bundle.brief=await require('./morning-brief.service').assembleBrief({includeScans:false,marketData:indexData});
    }
  }
  assertDataMode(mode);
  return derive(bundle);
}
function createObservations(preview,mode=isDemoMode) {
  let cached;
  return async function read() {
    const demo=mode();
    const generation=getDataModeGeneration();
    const key=JSON.stringify([demo,generation,expectedClose(),new Date(Date.now()+19800000).toISOString().slice(0,10)]);
    if(!cached||key!==cached.key||Date.now()>=cached.until){
      const entry={key,until:Infinity};
      cached=entry;
      entry.pending=(async()=>{
        try{
          const supplied=preview?.universe?await preview.universe():null;
          const data=supplied?.synthetic===demo?supplied:await daily(demo);
          if(data&&data.synthetic!==demo)return null;
          return derive(data);
        }finally{entry.until=Date.now()+15000;}
      })();
    }
    const value=await cached.pending;
    if(demo!==mode()||generation!==getDataModeGeneration())throw Error('Market mode changed');
    return value;
  };
}
module.exports={createObservations,derive,dailyBundle,readRequestedObservations};
