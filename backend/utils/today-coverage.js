// Conservative completed weekday close; holidays require a verified exchange
// calendar. Until then a holiday may produce "delayed", never false "current".
const dimensions = ['rsiZone','trendBias','macdBias','volumeBand'];
const validDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
const known = v => typeof v === 'string' && v.length > 0 && v !== 'unknown';
// Operator/test exceptions use IST publication cutoffs, null for a holiday.
// Without an exchange calendar the weekday schedule is explicitly provisional.
function cutoff(date,calendar={}) {
  if(!validDate(date))throw Error('Invalid session');
  if(!Object.hasOwn(calendar,date))return [0,6].includes(new Date(date).getUTCDay())?null:'16:00';
  const value=calendar[date];
  if(value!==null&&(typeof value!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)))throw Error('Invalid IST cutoff');
  return value;
}
function previousSession(date,calendar) {
  const d=new Date(date);
  do {
    d.setUTCDate(d.getUTCDate()-1);
    date=d.toISOString().slice(0,10);
  } while(!cutoff(date,calendar));
  return date;
}
function expectedClose(now=Date.now(),calendar) {
  const ist=new Date(now+19800000).toISOString();
  const date=ist.slice(0,10),end=cutoff(date,calendar);
  return end&&ist.slice(11,16)>=end?date:previousSession(date,calendar);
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
  if(!demo&&previousSession(asOf)!==previousAsOf)return {...out,reason:'Non-consecutive sessions'};
  if(!dimensions.every(k=>known(entry.state?.[k])&&known(entry.prevState?.[k])))return {...out,reason:'Comparison indicators incomplete'};
  return {...out,comparison:'comparable'};
}
module.exports={expectedClose,previousSession,cutoff,classify};
