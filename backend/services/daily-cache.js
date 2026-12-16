'use strict';
// Process-local, generic NSE data only. The caller owns the provider and
// dataset, never a request parameter. Broker quotes have a separate coordinator.
class DailyCache {
  constructor({now=Date.now, ttl=300000, backoff=30000, limit=500, budget=60}={}) {
    Object.assign(this,{now,ttl,backoff,limit,budget});
    this.entries = new Map();
    this.calls = [];
  }

  async read({symbol,session,demo,dataset='candles',source=demo?'sample':'yahoo'}, load) {
    if(typeof symbol!=='string'||!/^[A-Z0-9&-]{1,20}$/.test(symbol)||
      typeof demo!=='boolean'||source!==(demo?'sample':'yahoo')||
      !['candles','evidence','indices'].includes(dataset)||!/^\d{4}-\d\d-\d\d$/.test(session))
      throw Error('Invalid generic observation');
    const id = JSON.stringify(['NSE',symbol,dataset,source,demo,session,'1d',2]);
    const now = this.now();
    let entry = this.entries.get(id);
    if(!entry) {
      for(const [key,row] of this.entries)
        if(!row.pending && row.session!==session && row.demo===demo)this.entries.delete(key);
      const universe = new Set([...this.entries.values()].filter(row=>row.demo===demo).map(row=>row.symbol));
      if(!universe.has(symbol)&&universe.size>=this.limit)throw Error('Daily universe full');
      entry={symbol,session,demo,until:0};
      this.entries.set(id,entry);
    }
    if(now>=entry.until && !entry.pending) {
      if(!demo && dataset!=='evidence'){
        this.calls=this.calls.filter(t=>now-t<60000);
        if(this.calls.length>=this.budget)throw Error('Daily provider budget exhausted');
        this.calls.push(now);
      }
      entry.pending=Promise.resolve().then(load).then(value=>{
        if(value==null||Array.isArray(value)&&!value.length)throw Error('Empty observation');
        entry.value=structuredClone(value);
        entry.until=this.now()+this.ttl;
        entry.error=null;
      }).catch(error=>{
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
