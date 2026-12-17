import {validateRule,validateRules,RULE_CAP} from './rulesContract';
import {isSampleProfile,samplePortable} from './sampleProfiles';
// Browser-owned profiles. No token, legacy profile mapping or network access.
export const BROWSER_SELECTION='es.browser.profile';
const DB='equitysaar-browser-v1',STORE='profiles';
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SYMBOL=/^[A-Z0-9&-]{1,20}$/;
const DECIMAL=/^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/;
export const selectedBrowserProfile=()=>localStorage.getItem(BROWSER_SELECTION);
export const selectBrowserProfile=id=>{if(!ID.test(id))throw new Error('Invalid profile');localStorage.setItem(BROWSER_SELECTION,id);};
export const leaveBrowserProfile=()=>localStorage.removeItem(BROWSER_SELECTION);
const exact=(value,keys)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const positive=value=>typeof value==='string'&&DECIMAL.test(value)&&Number(value)>0&&Number(value)<=100000000;
const nameValid=name=>typeof name==='string'&&name===name.trim()&&name.length>=1&&name.length<=60&&Array.from(name).every(ch=>ch.charCodeAt(0)>=32&&ch.charCodeAt(0)!==127);
const distinct=rows=>new Set(rows.map(row=>row.symbol)).size===rows.length;
function preferences(value){
  if(!exact(value,['displayName','riskLevel','capital'])||!nameValid(value.displayName)||!['CONSERVATIVE','MODERATE','AGGRESSIVE'].includes(value.riskLevel)||!positive(value.capital))throw new Error('Invalid profile preferences');
  return {...value};
}
function paperRecord(value){
  if(!exact(value,['id','symbol','quantity','entryPrice','exitPrice','openedAt','closedAt'])||!ID.test(value.id)||!SYMBOL.test(value.symbol)||!positive(value.quantity)||!positive(value.entryPrice))throw new Error('Invalid paper trade');
  const validTime=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
  if(!validTime(value.openedAt)||(value.closedAt!==null&&!validTime(value.closedAt))||(value.closedAt===null)!==(value.exitPrice===null)||(value.closedAt!==null&&(value.closedAt<value.openedAt||!positive(value.exitPrice))))throw new Error('Invalid paper close');
  return {...value};
}
export function validateVirtual(value){
  if(!exact(value,['id','name','positions','observations'])||typeof value.id!=='string'||!ID.test(value.id)||!nameValid(value.name)||!Array.isArray(value.positions)||value.positions.length>25||!Array.isArray(value.observations)||value.observations.length>60)throw new Error('Invalid virtual portfolio');
  for(const row of value.positions)if(!exact(row,['symbol','quantity','avgPrice'])||typeof row.symbol!=='string'||!SYMBOL.test(row.symbol)||!positive(row.quantity)||!positive(row.avgPrice))throw new Error('Invalid virtual holding');
  for(const row of value.observations)if(!exact(row,['date','value'])||typeof row.date!=='string'||!/^(?:19|20)\d{2}-\d{2}-\d{2}$/.test(row.date)||!Number.isFinite(Date.parse(row.date))||new Date(row.date).toISOString().slice(0,10)!==row.date||!positive(row.value))throw new Error('Invalid valuation observation');
  if(!distinct(value.positions)||new Set(value.observations.map(row=>row.date)).size!==value.observations.length)throw new Error('Duplicate virtual row');
  return {...value,positions:value.positions.map(row=>({...row})).sort((a,b)=>a.symbol.localeCompare(b.symbol)),observations:value.observations.map(row=>({...row})).sort((a,b)=>a.date.localeCompare(b.date))};
}
export function validatePortable(value){
  if(value?.version===4){
    if(!exact(value,['version','name','watchlist','holdings','preferences','paper','virtual','rules']))throw new Error('Invalid browser workspace');
    const {rules,...base}=value;
    return {...validatePortable({...base,version:3}),version:4,rules:validateRules(rules)};
  }
  if(value?.version===3){
    if(!exact(value,['version','name','watchlist','holdings','preferences','paper','virtual'])||!Array.isArray(value.virtual)||value.virtual.length>10)throw new Error('Invalid browser workspace');
    const base=validatePortable({version:2,name:value.name,watchlist:value.watchlist,holdings:value.holdings,preferences:value.preferences,paper:value.paper});
    const virtual=value.virtual.map(validateVirtual);
    if(new Set(virtual.map(row=>row.id)).size!==virtual.length)throw new Error('Duplicate virtual portfolio');
    return {...base,version:3,virtual};
  }
  if(value?.version===2){
    if(!exact(value,['version','name','watchlist','holdings','preferences','paper'])||!Array.isArray(value.paper)||value.paper.length>100)throw new Error('Invalid browser workspace');
    const base=validatePortable({version:1,name:value.name,watchlist:value.watchlist,holdings:value.holdings});
    const paper=value.paper.map(paperRecord);
    if(new Set(paper.map(row=>row.id)).size!==paper.length)throw new Error('Duplicate paper trade');
    return {...base,version:2,preferences:value.preferences===null?null:preferences(value.preferences),paper};
  }
  if(!exact(value,['version','name','watchlist','holdings'])||value.version!==1||!nameValid(value.name)||!Array.isArray(value.watchlist)||value.watchlist.length>25||!Array.isArray(value.holdings)||value.holdings.length>100)throw new Error('Invalid browser workspace');
  for(const row of value.watchlist)if(!exact(row,['symbol'])||typeof row.symbol!=='string'||!SYMBOL.test(row.symbol))throw new Error('Invalid watchlist');
  for(const row of value.holdings)if(!exact(row,['symbol','quantity','avgPrice'])||typeof row.symbol!=='string'||!SYMBOL.test(row.symbol)||!positive(row.quantity)||!positive(row.avgPrice))throw new Error('Invalid holding');
  if(!distinct(value.watchlist)||!distinct(value.holdings))throw new Error('Duplicate symbol');
  return {version:1,name:value.name,watchlist:value.watchlist.map(({symbol})=>({symbol})),holdings:value.holdings.map(({symbol,quantity,avgPrice})=>({symbol,quantity,avgPrice}))};
}
export function parsePortable(text){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>128*1024)throw new Error('Backup too large');
  return validatePortable(JSON.parse(text));
}
export function portableWorkspace(profile){
  const strip=({revision,...row})=>row;
  const base={version:3,name:profile.name,watchlist:profile.watchlist.map(({symbol})=>({symbol})),holdings:profile.holdings.map(({symbol,quantity,avgPrice})=>({symbol,quantity,avgPrice})),preferences:profile.preferences?strip(profile.preferences):null,paper:(profile.paper||[]).map(strip),virtual:(profile.virtual||[]).map(strip)};
  const rules=(profile.rules||[]).map(strip);
  return validatePortable(rules.length?{...base,version:4,rules}:base);
}
export function downloadBackup(profile){
  const json=JSON.stringify(portableWorkspace(profile));
  if(new TextEncoder().encode(json).length>128*1024)throw Error('Backup too large');
  const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='equitysaar-browser-backup.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function validateRecord(value){
  if(value?.version===1&&exact(value,['id','version','name','watchlist','holdings']))value={...value,version:2,preferences:null,paper:[]};
  if(value?.version===2&&exact(value,['id','version','name','watchlist','holdings','preferences','paper']))value={...value,version:3,virtual:[]};
  if(value?.version===3&&exact(value,['id','version','name','watchlist','holdings','preferences','paper','virtual']))value={...value,version:4,rules:[]};
  if(!exact(value,['id','version','name','watchlist','holdings','preferences','paper','virtual','rules'])||value.version!==4||!ID.test(value.id)||!Array.isArray(value.watchlist)||!Array.isArray(value.holdings)||!Array.isArray(value.paper)||!Array.isArray(value.virtual))throw new Error('Invalid stored profile');
  if(!Array.isArray(value.rules))throw new Error('Invalid saved rules');
  for(const row of value.rules){const {revision,...definition}=row;if(!ID.test(revision))throw new Error('Invalid rule revision');validateRule(definition);}
  for(const row of value.virtual)if(!exact(row,['id','name','positions','observations','revision'])||!ID.test(row.revision))throw new Error('Invalid stored virtual portfolio');
  if(value.preferences!==null&&(!exact(value.preferences,['displayName','riskLevel','capital','revision'])||!ID.test(value.preferences.revision)))throw new Error('Invalid preferences');
  for(const row of value.paper)if(!exact(row,['id','symbol','quantity','entryPrice','exitPrice','openedAt','closedAt','revision'])||!ID.test(row.revision))throw new Error('Invalid stored paper row');
  for(const row of value.watchlist)if(!exact(row,['symbol','revision'])||!ID.test(row.revision))throw new Error('Invalid stored row');
  for(const row of value.holdings)if(!exact(row,['symbol','quantity','avgPrice','revision'])||!ID.test(row.revision))throw new Error('Invalid stored row');
  portableWorkspace(value);return value;
}
function open(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id'});
    req.onerror=()=>reject(req.error);req.onblocked=()=>reject(new Error('Browser database blocked'));
    req.onsuccess=()=>resolve(req.result);
  });
}
async function tx(mode,work){
  const db=await open();
  try{return await new Promise((resolve,reject)=>{
    const transaction=db.transaction(STORE,mode);
    let result,problem;
    const done=value=>{result=value;};
    const abort=error=>{problem=error;transaction.abort();};
    transaction.oncomplete=()=>resolve(result);
    transaction.onabort=()=>reject(problem||transaction.error||new Error('Browser save failed'));
    try{work(transaction.objectStore(STORE),done,abort);}catch(error){abort(error);}
  });}finally{db.close();}
}
export async function listBrowserProfiles(){
  return tx('readonly',(store,done,abort)=>{
    const req=store.getAll();
    req.onsuccess=()=>{try{done(req.result.map(validateRecord).filter(row=>!isSampleProfile(row.id)).map(({id,name})=>({id,name})));}catch(error){abort(error);}};
  });
}
export async function readBrowserProfile(id){
  if(!ID.test(id||''))throw new Error('Invalid profile');
  return tx('readonly',(store,done,abort)=>{
    const req=store.get(id);
    req.onsuccess=()=>{try{done(validateRecord(req.result));}catch(error){abort(error);}};
  });
}
function storedProfile(value,id){
  const clean=validatePortable(value);
  return {...clean,version:4,id,watchlist:clean.watchlist.map(item=>({...item,revision:crypto.randomUUID()})),holdings:clean.holdings.map(item=>({...item,revision:crypto.randomUUID()})),preferences:clean.preferences?{...clean.preferences,revision:crypto.randomUUID()}:null,paper:(clean.paper||[]).map(item=>({...item,revision:crypto.randomUUID()})),virtual:(clean.virtual||[]).map(item=>({...item,revision:crypto.randomUUID()})),rules:(clean.rules||[]).map(item=>({...item,revision:crypto.randomUUID()}))};
}
export async function importBrowserProfile(value){
  const row=storedProfile(value,crypto.randomUUID());
  return tx('readwrite',(store,done,abort)=>{
    const count=store.count();
    count.onsuccess=()=>{if(count.result>=20){abort(new Error('Profile capacity reached'));return;}store.add(row);done(row);};
  });
}
export async function openSampleProfile(id,{reset=false}={}){
  if(!isSampleProfile(id))throw Error('Invalid sample profile');
  return tx('readwrite',(store,done,abort)=>{
    const req=store.get(id);
    req.onsuccess=()=>{try{
      if(req.result&&!reset)return done(validateRecord(req.result));
      const row=validateRecord(storedProfile(samplePortable(id),id));
      store.put(row);done(row);
    }catch(error){abort(error);}};
  });
}
export const createBrowserProfile=name=>importBrowserProfile({version:1,name:name.trim(),watchlist:[],holdings:[]});
export async function changeBrowserProfile(id,feature,action,body){
  if(!ID.test(id||'')||!['watchlist','holdings'].includes(feature)||!['add','update','remove'].includes(action))throw new Error('Invalid change');
  return tx('readwrite',(store,done,abort)=>{
    const req=store.get(id);
    req.onsuccess=()=>{
      try{
        if(selectedBrowserProfile()!==id)throw new Error('Profile changed');
        const profile=validateRecord(req.result),rows=profile[feature],index=rows.findIndex(row=>row.symbol===body.symbol);
        if((action==='add'&&index!==-1)||(action!=='add'&&(index===-1||rows[index].revision!==body.revision)))throw new Error('conflict');
        if(action==='remove')rows.splice(index,1);
        else{
          if(feature==='watchlist'&&action!=='add')throw new Error('Invalid change');
          const row=feature==='watchlist'?{symbol:body.symbol,revision:crypto.randomUUID()}:{symbol:body.symbol,quantity:body.quantity,avgPrice:body.avgPrice,revision:crypto.randomUUID()};
          if(action==='add')rows.push(row);else rows[index]=row;
        }
        validateRecord(profile);store.put(profile);done(profile);
      }catch(error){abort(error);}
    };
  });
}

export async function changeBrowserPersonal(id,feature,action,body){
  if(!ID.test(id||'')||!['preferences','paper','virtual','rules'].includes(feature))throw new Error('Invalid change');
  return tx('readwrite',(store,done,abort)=>{
    const req=store.get(id);
    req.onsuccess=()=>{
      try{
        if(selectedBrowserProfile()!==id)throw new Error('Profile changed');
        const profile=validateRecord(req.result);
        if(feature==='preferences'&&action==='save'){
          if((profile.preferences?.revision??null)!==body.revision)throw new Error('conflict');
          profile.preferences={...preferences(body.profile),revision:crypto.randomUUID()};
        }else if(feature==='paper'&&action==='open'){
          if(!exact(body,['id','symbol','quantity','entryPrice'])||profile.paper.some(row=>row.id===body.id))throw new Error('conflict');
          if(profile.paper.length>=100)throw new Error('capacity');
          profile.paper.push({...paperRecord({...body,openedAt:new Date().toISOString(),closedAt:null,exitPrice:null}),revision:crypto.randomUUID()});
        }else if(feature==='paper'&&action==='close'){
          const row=profile.paper.find(item=>item.id===body.id&&item.revision===body.revision&&item.closedAt===null);
          if(!row)throw new Error('conflict');
          Object.assign(row,{exitPrice:body.exitPrice,closedAt:new Date().toISOString(),revision:crypto.randomUUID()});
        }else if(feature==='rules'&&action==='save'){
          const rule=validateRule(body.rule);
          const index=profile.rules.findIndex(row=>row.id===rule.id);
          if(body.revision===null){
            if(index!==-1)throw new Error('conflict');
            if(profile.rules.filter(row=>row.kind===rule.kind).length>=RULE_CAP)throw new Error('capacity');
            profile.rules.push({...rule,revision:crypto.randomUUID()});
          }else{
            if(index===-1||profile.rules[index].revision!==body.revision||profile.rules[index].kind!==rule.kind)throw new Error('conflict');
            profile.rules[index]={...rule,revision:crypto.randomUUID()};
          }
        }else if(feature==='rules'&&action==='remove'){
          const index=profile.rules.findIndex(row=>row.id===body.id&&row.revision===body.revision);
          if(index===-1)throw new Error('conflict');
          profile.rules.splice(index,1);
        }else if(feature==='virtual'&&action==='save'){
          const value=validateVirtual(body.portfolio);
          const index=profile.virtual.findIndex(row=>row.id===value.id);
          if(body.revision===null){
            if(index!==-1)throw new Error('conflict');
            if(profile.virtual.length>=10)throw new Error('capacity');
            profile.virtual.push({...value,revision:crypto.randomUUID()});
          }else{
            if(index===-1||profile.virtual[index].revision!==body.revision)throw new Error('conflict');
            profile.virtual[index]={...value,revision:crypto.randomUUID()};
          }
        }else if(feature==='virtual'&&action==='remove'){
          const index=profile.virtual.findIndex(row=>row.id===body.id&&row.revision===body.revision);
          if(index===-1)throw new Error('conflict');
          profile.virtual.splice(index,1);
        }else throw new Error('Invalid change');
        validateRecord(profile);store.put(profile);done(profile);
      }catch(error){abort(error);}
    };
  });
}

export function importBrowserHoldings(id,rows){
  return tx('readwrite',(store,done,abort)=>{
    const req=store.get(id);
    req.onsuccess=()=>{
      try{
        if(selectedBrowserProfile()!==id)throw Error('Profile changed');
        const profile=validateRecord(req.result);
        for(const {symbol,quantity,avgPrice} of rows)
          profile.holdings.push({symbol,quantity,avgPrice,revision:crypto.randomUUID()});
        validateRecord(profile);
        store.put(profile);
        done({imported:rows.length});
      }catch(error){abort(error);}
    };
  });
}
