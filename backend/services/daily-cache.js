'use strict';
const {audit}=require('../utils/provider-audit');
// Process-local, generic NSE data only. The caller owns the provider and
// dataset, never a request parameter. Broker quotes have a separate coordinator.
class DailyCache {
  constructor({now=Date.now, ttl=300000, backoff=30000, limit=500, budget=60}={}) {
    Object.assign(this,{now,ttl,backoff,limit,budget});
    this.limit=Math.min(500,limit);
    this.active=0;
    this.waiters=[];
    this.attempts=new Map();
    this.entries = new Map();
    this.calls = [];
  }

  // Rotate actual provider attempts, including failures. Budget deferrals
  // must not move to the back of the queue or consume the retry interval.
  refreshOrder(symbols,demo) {
    return demo?[...symbols]:[...symbols].sort((a,b)=>
      (this.attempts.get(a)??-Infinity)-(this.attempts.get(b)??-Infinity));
  }

  async fetch(symbol,load) {
    if(this.active>=4)await new Promise(resolve=>this.waiters.push(resolve));
    else this.active++;
    try {
      const now=this.now();
      this.calls=this.calls.filter(t=>now-t<60000);
      if(this.calls.length>=this.budget)throw Object.assign(Error('Daily provider budget exhausted'),{deferred:true});
      this.calls.push(now);
      this.attempts.delete(symbol);
      this.attempts.set(symbol,now);
      if(this.attempts.size>this.limit)this.attempts.delete(this.attempts.keys().next().value);
      return await load();
    } finally {
      if(this.waiters.length)this.waiters.shift()();
      else this.active--;
    }
  }

  async read({symbol,session,demo,dataset='candles',source=demo?'sample':'yahoo',window=''}, load) {
    if(typeof symbol!=='string'||!/^[A-Z0-9&-]{1,20}$/.test(symbol)||
      typeof demo!=='boolean'||source!==(demo?'sample':'yahoo')||
      !['candles','evidence','indices'].includes(dataset)||!/^\d{4}-\d\d-\d\d$/.test(session)||
      (window!==''&&(dataset!=='evidence'||!/^\d{4}-\d\d-\d\d:(pre|am|pm|closed)$/.test(window))))
      throw Error('Invalid generic observation');
    const id = JSON.stringify(['NSE',symbol,dataset,source,demo,session,'1d',2,window]);
    const now = this.now();
    let entry = this.entries.get(id);
    if(!entry) {
      for(const [key,row] of this.entries)
        if(!row.pending && row.demo===demo&&(row.session!==session||row.dataset===dataset&&row.window!==window))this.entries.delete(key);
      const universe = new Set([...this.entries.values()].filter(row=>row.demo===demo).map(row=>row.symbol));
      if(!universe.has(symbol)&&universe.size>=this.limit)throw Error('Daily universe full');
      entry={symbol,session,demo,dataset,window,until:0};
      this.entries.set(id,entry);
    }
    if(!demo&&dataset==='evidence'&&now<entry.until&&!entry.error)audit('yahoo','ANALYSIS_HIT',symbol);
    if(now>=entry.until && !entry.pending) {
      const upstream=!demo&&dataset!=='evidence';
      entry.pending=Promise.resolve().then(()=>upstream?this.fetch(symbol,load):load()).then(value=>{
        if(value==null||Array.isArray(value)&&!value.length)throw Error('Empty observation');
        entry.value=structuredClone(value);
        if(!demo&&dataset==='evidence')audit('yahoo','ANALYSIS_CALCULATED',symbol);
        entry.until=this.now()+(window?86400000:this.ttl);
        entry.error=null;
      }).catch(error=>{
        if(error.deferred)throw error;
        entry.error={notFound:!!error.notFound};
        entry.until=this.now()+this.backoff;
      }).finally(()=>{entry.pending=null;});
    }
    if(entry.pending)await entry.pending;
    if(entry.error)throw Object.assign(Error('Daily observation unavailable'),entry.error,
      {stale:entry.value!==undefined,lastGood:structuredClone(entry.value)});
    return structuredClone(entry.value);
  }
}
module.exports={DailyCache,dailyCache:new DailyCache()};
