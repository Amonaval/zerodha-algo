// Conservative completed weekday close; holidays require a verified exchange
// calendar. Until then a holiday may produce "delayed", never false "current".
const dimensions = ['rsiZone','trendBias','macdBias','volumeBand'];
const validDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
const known = v => typeof v === 'string' && v.length > 0 && v !== 'unknown';
function expectedClose(now=Date.now()) {
  const d=new Date(now+19800000);
  if(d.getUTCHours()<16)d.setUTCDate(d.getUTCDate()-1);
  while(d.getUTCDay()===0||d.getUTCDay()===6)d.setUTCDate(d.getUTCDate()-1);
  return d.toISOString().slice(0,10);
}
function classify(symbol,entry,snapshot,expected,demo=false) {
  const asOf=entry?.candleDate??null, previousAsOf=entry?.prevCandleDate??null;
  const out={symbol,asOf,previousAsOf,source:entry?.source??null,availability:'available',freshness:'unknown',comparison:'insufficient',reason:null};
  if(snapshot?.invalid?.includes(symbol))return {...out,availability:'invalid',reason:'Symbol not found'};
  if(snapshot?.failed?.includes(symbol))return {...out,availability:'failed',freshness:entry?'delayed':'unknown',reason:'Latest provider refresh failed'};
  if(!entry)return {...out,availability:'pending',reason:'No snapshot for symbol'};
  if((entry.source==='demo')!==demo)return {...out,availability:'failed',reason:'Data mode mismatch'};
  if(!validDate(asOf)||!validDate(previousAsOf)||previousAsOf>=asOf)return {...out,reason:'Two dated closes required'};
  if(!demo&&asOf!==expected)return {...out,freshness:asOf<expected?'delayed':'unknown',reason:'Expected completed weekday close not available'};
  out.freshness=demo?'sample':'current';
  if(!dimensions.every(k=>known(entry.state?.[k])&&known(entry.prevState?.[k])))return {...out,reason:'Comparison indicators incomplete'};
  return {...out,comparison:'comparable'};
}
module.exports={expectedClose,classify};
