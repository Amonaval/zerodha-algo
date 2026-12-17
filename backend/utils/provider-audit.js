'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {enabled:controlEnabled}=require('../config/runtime-controls');
const dir=path.resolve(__dirname,'../../logs');
const events=new Set(['CACHE_HIT','CACHE_MISS','COALESCED','CACHE_UPDATED','CACHE_FAILED','BUDGET_DEFERRED','ANALYSIS_HIT','ANALYSIS_CALCULATED','REQUEST_START','REQUEST_END','REQUEST_FAILED']);
const providers=new Set(['yahoo','supabase','kite']);
const MAX=5*1024*1024;
function audit(provider,event,operation,{status,durationMs}={}){
  if(!controlEnabled('diagnostics',process.env.MARKET_DATA_AUDIT==='true')||!providers.has(provider)||!events.has(event)||
    typeof operation!=='string'||!/^[A-Za-z0-9&^._:-]{1,64}$/.test(operation))return;
  try{
    fs.mkdirSync(dir,{recursive:true});
    const file=path.join(dir,'market-data.log');
    if(fs.existsSync(file)&&fs.statSync(file).size>=MAX){
      const old=file+'.1';if(fs.existsSync(old))fs.unlinkSync(old);fs.renameSync(file,old);
    }
    fs.appendFileSync(file,JSON.stringify({time:new Date().toISOString(),provider,event,operation,
      ...(Number.isInteger(status)?{status}:{}),...(Number.isFinite(durationMs)?{durationMs}: {})})+'\n',{mode:0o600});
  }catch{/* diagnostics must not interrupt acquisition */}
}
async function auditedRequest(provider,operation,request){
  const start=Date.now();audit(provider,'REQUEST_START',operation);
  try{const result=await request();audit(provider,'REQUEST_END',operation,{status:result?.status,durationMs:Date.now()-start});return result;}
  catch(error){audit(provider,'REQUEST_FAILED',operation,{status:error?.response?.status,durationMs:Date.now()-start});throw error;}
}
// Bounded read of the current rolling file, with a second allowlist at the
// response boundary. Never return arbitrary log content or request payloads.
function recentAudit(){
  const file=path.join(dir,'market-data.log');
  const counts={};let records=[];
  try{
    const fd=fs.openSync(file,'r');
    try{
      const size=fs.fstatSync(fd).size,start=Math.max(0,size-256*1024),bytes=Buffer.alloc(size-start);
      fs.readSync(fd,bytes,0,bytes.length,start);
      const lines=bytes.toString('utf8').split('\n');if(start)lines.shift();
      for(const line of lines){
        try{
          const {time,provider,event,operation,status,durationMs}=JSON.parse(line);
          if(!providers.has(provider)||!events.has(event)||!Number.isFinite(Date.parse(time))||typeof operation!=='string'||!/^[A-Za-z0-9&^._:-]{1,64}$/.test(operation))continue;
          counts[event]=(counts[event]||0)+1;
          records.push({time,provider,event,operation,...(Number.isInteger(status)?{status}:{}),...(Number.isFinite(durationMs)?{durationMs}:{})});
        }catch{/* ignore incomplete or invalid records */}
      }
    }finally{fs.closeSync(fd);}
  }catch(error){if(error.code!=='ENOENT')throw error;}
  return {counts,records:records.slice(-100).reverse(),scope:'Current log tail (up to 256 KiB)'};
}
module.exports={audit,auditedRequest,recentAudit};
