'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {audit}=require('../utils/provider-audit');
const {dailyUniverse}=require('../config/sector-mapping');
const controls=require('../config/runtime-controls');
const SYMBOL=/^[A-Z0-9&-]{1,20}$/;

// Local IST weekday windows. Exchange holidays remain provisional until an
// approved calendar is available. Before 08:30 only a cold symbol may acquire.
function dailyWindow(now=Date.now()) {
  const ist=new Date(now+19800000);
  const date=ist.toISOString().slice(0,10);
  const minutes=ist.getUTCHours()*60+ist.getUTCMinutes();
  const open=![0,6].includes(ist.getUTCDay());
  const phase=minutes<510?'pre':minutes<990?'am':'pm';
  return {open,phase,slot:date+':'+(phase==='pm'?'pm':'am'),key:date+':'+(open?phase:'closed')};
}
function localPersonalEnabled(env=process.env) {
  return env.NODE_ENV!=='production'&&env.EQUITYSAAR_LOCAL_ACCOUNT_SECTION==='true'&&
    String(env.PORT||5000)==='5000'&&env.LOCAL_DAILY_PERSONAL_ACK==='true';
}

// Personal reads are initiated only by the loopback-checked observations route.
// Generic services cannot borrow personal rights or expand the shared universe.
function dailyAllowed(purpose='shared',symbol) {
  if(require('../config/kite.config').isDemoMode()||!controls.enabled('dailyResearch'))return false;
  const scheduled=purpose==='scheduled'||purpose==='background';
  if(!controls.enabled(scheduled?'scheduledRefresh':'requestedResearch'))return false;
  if(purpose==='personal')return localPersonalEnabled();
  if(purpose==='scheduled'&&localPersonalEnabled())return true;
  return ['scheduled','background','shared'].includes(purpose)&&process.env.SHARED_DAILY_APPROVED_ACK==='true'&&
    (symbol===undefined||dailyUniverse.includes(symbol));
}

// Per backend instance, generic provider data only. Persist the attempt before
// I/O, so a restart/crash cannot give the same symbol another provider call.
// Budget deferrals did not call the provider and do not consume the slot.
class DailyAcquisition {
  constructor({directory,now=Date.now,limit=500}) {
    Object.assign(this,{directory,now,limit});
    this.pending=new Map();
  }
  symbols() {
    try{return fs.readdirSync(this.directory).filter(file=>/^[A-Z0-9&-]{1,20}\.json$/.test(file)).map(file=>file.slice(0,-5));}
    catch(error){if(error.code==='ENOENT')return [];throw error;}
  }
  read(symbol,load) {
    if(typeof symbol!=='string'||!SYMBOL.test(symbol))return Promise.reject(Error('Invalid daily instrument'));
    if(this.pending.has(symbol))audit('yahoo','COALESCED',symbol);
    if(!this.pending.has(symbol)){
      const pending=this._read(symbol,load).finally(()=>this.pending.delete(symbol));
      this.pending.set(symbol,pending);
    }
    return this.pending.get(symbol).then(value=>structuredClone(value));
  }
  async _read(symbol,load) {
    const file=path.join(this.directory,symbol+'.json');
    let previous=null;
    try{previous=JSON.parse(fs.readFileSync(file,'utf8'));}
    catch(error){if(error.code!=='ENOENT')throw Error('Daily acquisition record unreadable');}
    if(previous&&(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}:(am|pm)$/.test(previous.slot)||!['ok','pending','failed','invalid'].includes(previous.status)))throw Error('Invalid daily acquisition record');
    const window=dailyWindow(this.now());
    const stored=record=>{
      if(record?.status==='ok'&&record.observation){audit('yahoo','CACHE_HIT',symbol);return record.observation;}
      if(!record)throw Object.assign(Error('Daily acquisition window not open'),{deferred:true});
      const lastGood=record.status==='invalid'?undefined:record.observation;
      throw Object.assign(Error('Daily provider observation unavailable'),{notFound:record.status==='invalid',stale:!!lastGood,lastGood});
    };
    if(!window.open||previous?.slot>=window.slot||window.phase==='pre'&&previous?.observation)return stored(previous);
    if(!previous&&this.symbols().length>=this.limit)throw Error('Daily acquisition capacity reached');
    fs.mkdirSync(this.directory,{recursive:true,mode:0o700});
    const write=record=>{
      fs.writeFileSync(file+'.tmp',JSON.stringify(record),{mode:0o600});
      fs.renameSync(file+'.tmp',file);
    };
    const requestedAt=new Date(this.now()).toISOString();
    const reserved={slot:window.slot,status:'pending',observation:previous?.status==='invalid'?undefined:previous?.observation};
    audit('yahoo','CACHE_MISS',symbol);
    write(reserved);
    try{
      const value=await load();
      if(value==null||Array.isArray(value)&&!value.length)throw Error('Empty daily observation');
      const observation={value,requestedAt,observedAt:new Date(this.now()).toISOString()};
      write({...reserved,status:'ok',observation});
      audit('yahoo','CACHE_UPDATED',symbol);
      return observation;
    }catch(error){
      if(error.deferred){audit('yahoo','BUDGET_DEFERRED',symbol);if(previous)write(previous);else fs.unlinkSync(file);throw error;}
      audit('yahoo','CACHE_FAILED',symbol);
      const failed={...reserved,status:error.notFound?'invalid':'failed'};
      write(failed);
      return stored(failed);
    }
  }
}
module.exports={DailyAcquisition,dailyWindow,localPersonalEnabled,dailyAllowed};
