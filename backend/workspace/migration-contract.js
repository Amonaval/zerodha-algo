'use strict';
const {createHash}=require('node:crypto');
const {exactObject,holding,symbol,revision,fail,MAX_HOLDINGS,MAX_WATCHLIST}=require('./contract');
const {profile,paperRow,MAX_PAPER}=require('./personal-contract');
const {validateRules}=require('./rules-contract');
const {virtualPortfolio,MAX_VIRTUAL}=require('./virtual-contract');
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const exact=(value,keys)=>{
  exactObject(value,keys);
  if(Object.keys(value).length!==keys.length)throw fail('invalid_input');
};
const nameValid=value=>typeof value==='string'&&value===value.trim()&&value.length>=1&&value.length<=60&&Array.from(value).every(ch=>ch.charCodeAt(0)>=32&&ch.charCodeAt(0)!==127);
function rows(value,max,decode,key){
  if(!Array.isArray(value)||value.length>max)throw fail('invalid_rows');
  const result=value.map(decode);
  if(new Set(result.map(row=>row[key])).size!==result.length)throw fail('invalid_rows');
  return result.sort((a,b)=>a[key].localeCompare(b[key]));
}
function parseBackup(value){
  if(!value||typeof value!=='object'||!([1,2,3,4].includes(value.version))||Buffer.byteLength(JSON.stringify(value))>128*1024)throw fail('invalid_input');
  const keys=['version','name','watchlist','holdings'];
  if(value.version>=2)keys.push('preferences','paper');
  if(value.version>=3)keys.push('virtual');
  if(value.version===4)keys.push('rules');
  exact(value,keys);
  if(!nameValid(value.name))throw fail('invalid_input');
  const watchlist=rows(value.watchlist,MAX_WATCHLIST,row=>{exact(row,['symbol']);return {symbol:symbol(row.symbol)};},'symbol');
  const holdings=rows(value.holdings,MAX_HOLDINGS,holding,'symbol');
  const preferences=value.version===1||value.preferences===null?null:profile(value.preferences);
  const paper=rows(value.version===1?[]:value.paper,MAX_PAPER,row=>{
    exact(row,['id','symbol','quantity','entryPrice','exitPrice','openedAt','closedAt']);
    const {revision:ignored,...clean}=paperRow({...row,revision:row.id});
    if(clean.openedAt!==row.openedAt||clean.closedAt!==row.closedAt)throw fail('invalid_input');
    return clean;
  },'id');
  const virtual=rows(value.version<3?[]:value.virtual,MAX_VIRTUAL,virtualPortfolio,'id');
  const rules=value.version===4?validateRules(value.rules):[];
  const payload={version:3,name:value.name,watchlist,holdings,preferences,paper,virtual};
  if(rules.length){payload.version=4;payload.rules=rules;}
  const units=value=>{const [a,b='']=value.split('.');return BigInt(a)*10000n+BigInt(b.padEnd(4,'0'));};
  const cost=holdings.reduce((sum,row)=>sum+units(row.quantity)*units(row.avgPrice),0n);
  const summary={holdings:holdings.length,watchlist:watchlist.length,preferences:preferences?1:0,paper:paper.length,virtual:virtual.length,acquisitionCost:(cost/100000000n)+'.'+String(cost%100000000n).padStart(8,'0')};
  if(rules.length)summary.rules=rules.length;
  if(![summary.holdings,summary.watchlist,summary.preferences,summary.paper,summary.virtual,rules.length].some(Boolean))throw fail('invalid_rows');
  return {payload,digest:hash(payload),summary};
}
function confirmationDigest(digest,session){return hash([digest,session.subject,session.viewId]);}
module.exports={parseBackup,confirmationDigest};
