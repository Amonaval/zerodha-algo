// Workspace acquisition-cost analytics, not live valuation or tax-lot accounting.
// Inputs follow the server's exact decimal-string contract (four places).
export function units(value) {
  if (typeof value !== 'string' || !/^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const result = BigInt(whole) * 10000n + BigInt(fraction.padEnd(4, '0'));
  return result > 0n && result <= 1000000000000n ? result : null;
}
const round = (n,d) => (n + d/2n)/d;
// Broker averages are reported at variable precision. Keep the original
// decimal for identity and calculate the extended cost before rounding to
// the existing 10^-8 INR amount scale. Saved workspace inputs remain 4dp.
export function brokerPrice(value){
  if(typeof value!=='string'&&typeof value!=='number')return null;
  const text=String(value);
  if(!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,20})?$/.test(text))return null;
  const [whole,fraction='']=text.split('.');
  const scale=10n**BigInt(fraction.length);
  const numerator=BigInt(whole)*scale+BigInt(fraction||'0');
  if(numerator<=0n||numerator>100000000n*scale)return null;
  return {numerator,scale,canonical:whole+(fraction.replace(/0+$/,'')?'.'+fraction.replace(/0+$/,''):'')};
}
export function brokerCost(quantity,averagePrice){
  const price=brokerPrice(averagePrice);
  return typeof quantity==='bigint'&&quantity>0n&&price?round(quantity*price.numerator*10000n,price.scale):null;
}
export function brokerAverageUnits(value){
  const price=brokerPrice(value);
  return price?round(price.numerator*10000n,price.scale):null;
}
export function rupees(cost) {
  // Products are scaled by 10^8; round only for display in paise.
  const paise=round(cost,1000000n);
  return '₹'+(paise/100n).toLocaleString('en-IN')+'.'+String(paise%100n).padStart(2,'0');
}
export function allocation(cost,total) {
  if (total===0n) return null;
  const points=round(cost*10000n,total);
  return Number(points)/100;
}
// Legacy workspace and daily observations are NSE-only when exchange is absent.
// An explicitly supplied exchange must never borrow another exchange's price.
export function instrumentKey(row) {
  const exchange=row?.exchange??'NSE';
  return ['NSE','BSE'].includes(exchange)&&typeof row?.symbol==='string'&&/^[A-Z0-9&-]{1,20}$/.test(row.symbol)
    ?exchange+':'+row.symbol:null;
}
function observationIndex(market) {
  const marks=new Map();
  if(market?.stale!==false||!Array.isArray(market.stocks))return marks;
  for(const row of market.stocks){
    const key=instrumentKey(row);
    if(!key||marks.has(key))return new Map();
    marks.set(key,row);
  }
  return marks;
}

// Only the ephemeral, explicitly reconciled combined row carries constituent
// lots. Keep their exact products rather than using a rounded weighted average.
function acquisition(row) {
  const quantity=units(row?.quantity),price=units(row?.avgPrice);
  if(quantity===null||price===null)return null;
  if(row.ownershipLots===undefined){
    if(row.brokerAvgPrice===undefined)return {quantity,cost:quantity*price};
    const cost=brokerCost(quantity,row.brokerAvgPrice);
    return row.source==='broker'&&cost!==null&&brokerAverageUnits(row.brokerAvgPrice)===price?{quantity,cost}:null;
  }
  if(row.source!=='combined'||!Array.isArray(row.ownershipLots)||row.ownershipLots.length!==2)return null;
  let total=0n,cost=0n;
  for(const lot of row.ownershipLots){
    const q=units(lot?.quantity),p=units(lot?.avgPrice);
    if(q===null||p===null)return null;
    const basis=lot.brokerAvgPrice===undefined?q*p:brokerCost(q,lot.brokerAvgPrice);
    if(basis===null||(lot.brokerAvgPrice!==undefined&&brokerAverageUnits(lot.brokerAvgPrice)!==p))return null;
    total+=q;cost+=basis;
  }
  return total===quantity&&round(cost,total)===price?{quantity,cost}:null;
}

export function summarizePortfolio(holdings,watchlist) {
  const seen=new Set(), isins=new Set(), tracked=new Set(watchlist.map(instrumentKey));
  const rows=[];
  for(const row of holdings){
    const basis=acquisition(row);
    const key=instrumentKey(row);
    const isin=typeof row?.isin==='string'&&/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(row.isin)?row.isin:null;
    if(!basis||!key||seen.has(key)||(isin&&isins.has(isin)))return {available:false};
    seen.add(key);
    if(isin)isins.add(isin);
    rows.push({symbol:row.symbol,...(row.exchange==='BSE'?{exchange:row.exchange}:{}),cost:basis.cost,tracked:tracked.has(key),source:row.source});
  }
  rows.sort((a,b)=>a.cost===b.cost?a.symbol.localeCompare(b.symbol):a.cost>b.cost?-1:1);
  const total=rows.reduce((sum,row)=>sum+row.cost,0n);
  const topFive=rows.slice(0,5).reduce((sum,row)=>sum+row.cost,0n);
  return {available:true,total,rows,largestWeight:rows.length?allocation(rows[0].cost,total):null,topFiveWeight:allocation(topFive,total),untracked:rows.filter(row=>!row.tracked).map(row=>row.symbol)};
}

// Current supplied close valuation is separate from prior-close comparability.
// Never substitute cost for a missing mark or mix sessions/partial sums into a total.
export function summarizeValuation(holdings,watchlist,market){
  const cost=summarizePortfolio(holdings,watchlist);
  const empty={available:false,covered:0,total:Array.isArray(holdings)?holdings.length:0,value:null,profit:null,coveredValue:null,coveredCost:null,largestWeight:null};
  if(!cost.available||!market||market.stale!==false||!Array.isArray(market.stocks))return empty;
  const marks=observationIndex(market);
  let value=0n,coveredCost=0n,largest=0n,covered=0;
  for(const row of holdings){
    const mark=units(marks.get(instrumentKey(row))?.close),basis=acquisition(row);
    if(mark===null||!basis)continue;
    const amount=basis.quantity*mark;
    value+=amount;coveredCost+=basis.cost;covered++;
    if(amount>largest)largest=amount;
  }
  const complete=holdings.length>0&&covered===holdings.length;
  return {available:covered>0,covered,total:holdings.length,value:complete?value:null,profit:complete?value-coveredCost:null,
    coveredValue:covered?value:null,coveredCost:covered?coveredCost:null,largestWeight:complete?allocation(largest,value):null};
}

export function validSession(date){
  return typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&
    new Date(date).toISOString().slice(0,10)===date;
}

// All amounts are scaled integers. Cash inflows are positive. The caller
// must know the timing of each flow, including an explicit zero for none.
function flowFactors(open,close,atOpen,atClose){
  if(![open,close,atOpen,atClose].every(value=>typeof value==='bigint'))return null;
  const base=open+atOpen, end=close-atClose;
  if(open<0n||base<=0n||close<0n||end<0n)return null;
  return {base,end};
}

export function percentChange(delta,base){
  if(base<=0n)return null;
  const result=Number((delta<0n?-1n:1n)*round((delta<0n?-delta:delta)*10000n,base))/100;
  return Number.isFinite(result)?result:null;
}

export function closeReturn(open,close,atOpen,atClose){
  const pair=flowFactors(open,close,atOpen,atClose);
  return pair?percentChange(pair.end-pair.base,pair.base):null;
}

// Time-weighted return for a reconciled ledger only. Each subperiod must
// contain no external flows except the two explicitly recorded boundaries.
export function linkedReturn(periods){
  if(!Array.isArray(periods)||!periods.length)return null;
  let numerator=1n,denominator=1n,last;
  for(const row of periods){
    if(!validSession(row?.previousSession)||!validSession(row.session)||row.previousSession>=row.session||
       (last&&(last.session!==row.previousSession||last.close!==row.open)))return null;
    const pair=flowFactors(row.open,row.close,row.atOpen,row.atClose);
    if(!pair)return null;
    numerator*=pair.end;
    denominator*=pair.base;
    last=row;
  }
  return percentChange(numerator-denominator,denominator);
}

function returnIndex(rows){
   if(!Array.isArray(rows)||rows.length<10)return null;
   const result=new Map();
   for(const row of rows){
     if(row?.comparable!==true||!Number.isFinite(row.change)||!validSession(row.session)||!validSession(row.previousSession)||row.previousSession>=row.session)continue;
     const key=row.previousSession+':'+row.session;
     if(result.has(key))return null;
     result.set(key,row.change);
   }
   return result.size>=10?result:null;
}

export function alignedReturnCorrelation(xs,ys){
 return correlateIndexes(returnIndex(xs),returnIndex(ys));
}

function correlateIndexes(a,b){
 if(!a||!b)return null;
 const keys=[...a.keys()].filter(key=>b.has(key)).sort().slice(-60);
 const n=keys.length;
 if(n<10)return null;
 const mx=keys.reduce((sum,key)=>sum+a.get(key),0)/n,my=keys.reduce((sum,key)=>sum+b.get(key),0)/n;
 let cov=0,sx=0,sy=0;
 for(const key of keys){const x=a.get(key)-mx,y=b.get(key)-my;cov+=x*y;sx+=x*x;sy+=y*y;}
 const denominator=Math.sqrt(sx*sy);
 if(!Number.isFinite(denominator)||denominator<=Number.EPSILON)return null;
 return {r:Math.round(Math.max(-1,Math.min(1,cov/denominator))*100)/100,samples:n};
}

function deriveHealth(marketState, pnlPct, technicals) {
  const { rsiZone, trendBias, macdBias } = marketState;
  const signals = [], riskFlags = [];

  if (technicals.rsi !== null && technicals.rsi !== undefined) {
    const r = technicals.rsi;
    if (rsiZone === 'overbought')       riskFlags.push(`RSI ${r.toFixed(1)} — overbought (research cue)`);
    else if (rsiZone === 'extreme_oversold') riskFlags.push(`RSI ${r.toFixed(1)} — extreme oversold`);
    else if (rsiZone === 'oversold')    riskFlags.push(`RSI ${r.toFixed(1)} — oversold`);
    else if (rsiZone === 'momentum' || rsiZone === 'strong') signals.push(`RSI ${r.toFixed(1)} — ${rsiZone} zone`);
    else signals.push(`RSI ${r.toFixed(1)} — building`);
  }

  if (trendBias === 'uptrend')      signals.push('Uptrend intact (above SMA20 & SMA50)');
  else if (trendBias === 'above_sma20') signals.push('Above SMA20');
  else if (trendBias === 'downtrend')   riskFlags.push('Downtrend — price below SMA20 & SMA50');
  else if (trendBias === 'below_sma20') riskFlags.push('Below SMA20');

  if (macdBias === 'bullish') signals.push('MACD bullish');
  else if (macdBias === 'bearish') riskFlags.push('MACD bearish');

  if (pnlPct > 5)        signals.push(`In profit +${pnlPct.toFixed(1)}%`);
  else if (pnlPct < -5)  riskFlags.push(`Significant loss ${pnlPct.toFixed(1)}%`);

  const urgent = (
    (rsiZone === 'extreme_oversold' && trendBias === 'downtrend') ||
    (rsiZone === 'overbought'       && trendBias === 'downtrend') ||
    pnlPct < -8
  );
  const watch = !urgent && (
    rsiZone === 'overbought' || rsiZone === 'oversold' || rsiZone === 'extreme_oversold' ||
    trendBias === 'downtrend' || pnlPct < -3
  );
  const review = !urgent && !watch && (
    (trendBias === 'below_sma20' && macdBias === 'bearish') || pnlPct < 0
  );

  let health, healthReason;
  if (urgent) {
    health = 'URGENT';
    healthReason = riskFlags[0] || 'Multiple risk factors — review immediately';
  } else if (watch) {
    health = 'WATCH';
    healthReason = riskFlags[0] || 'Potential risk — monitor closely';
  } else if (review) {
    health = 'REVIEW';
    healthReason = 'Mixed signals — review before adding to position';
  } else if (!trendBias || trendBias==='unknown') {
    health='REVIEW';
    healthReason='Insufficient comparable indicator history';
  } else {
    health = 'HOLD';
    healthReason = signals[0] ? `${signals[0]} — technical observation, not an investment decision` : 'Setup looks intact';
  }

  return { health, healthReason, signals, riskFlags };
}

// Project only after the owner-specific holdings have been read. Decimal
// products stay in 1e-8 INR until the final presentation boundary.
function asNumber(value) {
  return value===null?null:Number(value)/1e8;
}
export function analyzePortfolio(rows,market) {
  const marks=observationIndex(market);
  const valuation=summarizeValuation(rows,[],market);
  const bySector=new Map();
  const counts={URGENT:0,WATCH:0,REVIEW:0,HOLD:0};
  const holdings=rows.map(holding=>{
    const {symbol,quantity,avgPrice,exchange}=holding;
    const row=marks.get(instrumentKey({symbol,exchange}));
    const sector=row?.sector||'Unknown';
    const base={symbol,...(exchange==='BSE'?{exchange}:{}),sector,qty:Number(quantity),entryPrice:Number(avgPrice)};
    const close=units(row?.close),basis=acquisition(holding);
    if(close===null||!basis){
      counts.REVIEW++;
      return {...base,currentPrice:null,pnlAbs:null,pnlPct:null,currentValue:null,health:'REVIEW',
        healthReason:'A current mark or valid cost is unavailable.',signals:[],riskFlags:[],noData:true};
    }
    const qty=basis.quantity;
    const bucket=bySector.get(sector)||{sector,symbols:[],total:0n};
    bucket.total+=qty*close;
    bucket.symbols.push(symbol);
    bySector.set(sector,bucket);
    const delta=close*qty-basis.cost;
    const pnlPct=percentChange(delta,basis.cost);
    const marketState=row.evidence?.state||{};
    const health=deriveHealth(marketState,pnlPct,row.evidence?.technicals||{});
    counts[health.health]++;
    return {...base,...health,currentPrice:Number(row.close),pnlAbs:asNumber(delta),pnlPct,
      currentValue:asNumber(qty*close),marketState};
  });
  const sectors=valuation.value===null?[]:[...bySector.values()].map(({sector,symbols,total})=>{
    const weight=allocation(total,valuation.value);
    return {sector,symbols,holdingCount:symbols.length,allocation:weight,allocRisk:weight>=40?'HIGH':weight>=25?'MEDIUM':'LOW'};
  }).sort((a,b)=>b.allocation-a.allocation);
  const correlations=[];
  // Index each history once. Uncovered holdings still count in valuation.
  const histories=[];
  for(const holding of holdings){
    const index=returnIndex(marks.get(instrumentKey(holding))?.evidence?.returnHistory);
    if(index)histories.push({holding,index});
  }
  for(let i=0;i<histories.length;i++)for(let j=i+1;j<histories.length;j++){
    const {holding:a,index:xs}=histories[i],{holding:b,index:ys}=histories[j];
    const result=correlateIndexes(xs,ys);
    if(!result||Math.abs(result.r)<0.4)continue;
    const risk=Math.abs(result.r)>=0.7?'HIGH':'MODERATE';
    const note=[a.sector,b.sector].includes('Unknown')?'Sector unknown':a.sector===b.sector?'Same sector · '+a.sector:'Cross-sector';
    correlations.push({...result,symbolA:a.exchange==='BSE'?'BSE:'+a.symbol:a.symbol,symbolB:b.exchange==='BSE'?'BSE:'+b.symbol:b.symbol,risk,note});
  }
  correlations.sort((a,b)=>Math.abs(b.r)-Math.abs(a.r));
  const risk=holdings.find(h=>h.health==='URGENT')||holdings.find(h=>h.health==='WATCH');
  return {holdings,sectors,correlations,summary:{...counts,totalHoldings:rows.length,
    portfolioValue:asNumber(valuation.value),totalPnL:asNumber(valuation.profit),
    totalPnLPct:valuation.profit===null?null:percentChange(valuation.profit,valuation.coveredCost),
    pricedHoldings:valuation.covered,coveredValue:asNumber(valuation.coveredValue),
    valuationSession:market?.session??null,topRisk:risk?.healthReason??null,
    dataSource:market?.synthetic?'demo':market?'daily':'unavailable'}};
}

// A single public timeline avoids repeating the same dates for every stock.
// Only exact matching suffixes are packed. Preserve exceptional intervals as-is.
export function compactHistories(market){
  const longest=market.stocks.reduce((best,row)=>{
    const history=row.evidence?.returnHistory;
    return history?.length>best.length?history:best;
  },[]);
  if(!longest.length)return market;
  const intervals=longest.map(({previousSession,session})=>({previousSession,session}));
  const stocks=market.stocks.map(row=>{
    const {returnHistory:history,...other}=row.evidence;
    if(!history?.length)return row;
    const offset=intervals.length-history.length;
    if(!history.every((item,i)=>item.comparable===true&&Number.isFinite(item.change)&&
      item.session===intervals[offset+i].session&&item.previousSession===intervals[offset+i].previousSession))return row;
    return {...row,evidence:{...other,changes:history.map(item=>item.change)}};
  });
  return {...market,intervals,stocks};
}

export function expandHistory(row,intervals){
  if(!row.evidence?.changes)return row;
  const {changes,...other}=row.evidence;
  const offset=intervals.length-changes.length;
  const returnHistory=changes.map((change,i)=>({...intervals[offset+i],change,comparable:true}));
  return {...row,evidence:{...other,returnHistory}};
}
