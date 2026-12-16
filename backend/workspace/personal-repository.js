'use strict';
const {randomUUID}=require('node:crypto');
const {fail,revision,decimal}=require('./contract');
const {MAX_PAPER,profile,paperRow}=require('./personal-contract');
const {MAX_VIRTUAL,virtualPortfolio}=require('./virtual-contract');
function personalRepository({url,key,request,subject,token}){
  const scope={user_id:'eq.'+subject};
  const PROFILE='es_profile_preferences',PAPER='es_paper_trades',VIRTUAL='es_virtual_portfolios';
  const str=value=>decimal(typeof value==='number'?String(value):value);
  async function call(table,method,filters={},body){
    const select=table===PROFILE?'user_id,display_name,risk_level,capital,revision':table===VIRTUAL?'user_id,id,slot,name,positions,observations,revision':'user_id,id,slot,symbol,quantity,entry_price,exit_price,opened_at,closed_at,revision';
    let response;
    try{
      response=await request(url+'/rest/v1/'+table+'?'+new URLSearchParams({select,...filters}),{
        method,redirect:'error',signal:AbortSignal.timeout(5000),
        headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'},
        ...(body===undefined?{}:{body:JSON.stringify(body)}),
      });
    }catch{throw fail('storage_unavailable',503);}
    if(response.status===409)throw fail('conflict',409);
    if(response.status===401||response.status===403)throw fail('authentication_required',401);
    if(!response.ok)throw fail('storage_unavailable',503);
    try{
      const rows=await response.json();
      if(!Array.isArray(rows))throw Error('response');
      return rows.map(row=>{
        if(row.user_id!==subject)throw Error('owner');
        if(table===PROFILE)return {...profile({displayName:row.display_name,riskLevel:row.risk_level,capital:str(row.capital)}),revision:revision(row.revision)};
        if(table===VIRTUAL){
          if(!Number.isInteger(row.slot)||row.slot<1||row.slot>MAX_VIRTUAL)throw Error('slot');
          return {...virtualPortfolio({id:row.id,name:row.name,positions:row.positions,observations:row.observations}),revision:revision(row.revision),slot:row.slot};
        }
        if(!Number.isInteger(row.slot)||row.slot<1||row.slot>MAX_PAPER)throw Error('slot');
        return {...paperRow({id:row.id,symbol:row.symbol,quantity:str(row.quantity),entryPrice:str(row.entry_price),exitPrice:row.exit_price===null?null:str(row.exit_price),openedAt:row.opened_at,closedAt:row.closed_at,revision:row.revision}),slot:row.slot};
      });
    }catch{throw fail('storage_unavailable',503);}
  }
  async function one(table,method,filters,body){
    const rows=await call(table,method,filters,body);
    if(rows.length!==1)throw fail('conflict',409);
    return rows[0];
  }
  const list=async()=>{
    const rows=await call(PAPER,'GET',{...scope,order:'opened_at.asc,id.asc',limit:String(MAX_PAPER+1)});
    if(rows.length>MAX_PAPER||new Set(rows.map(row=>row.slot)).size!==rows.length||new Set(rows.map(row=>row.id)).size!==rows.length)throw fail('storage_unavailable',503);
    return rows;
  };
  const virtualList=async()=>{
    const rows=await call(VIRTUAL,'GET',{...scope,order:'slot.asc',limit:String(MAX_VIRTUAL+1)});
    if(rows.length>MAX_VIRTUAL||new Set(rows.map(row=>row.slot)).size!==rows.length||new Set(rows.map(row=>row.id)).size!==rows.length)throw fail('storage_unavailable',503);
    return rows;
  };
  return {
    async readVirtual(){return (await virtualList()).map(({slot,...row})=>row);},
    async saveVirtual(value,oldRevision){
      const {id,...body}=value;
      if(oldRevision!==null)return one(VIRTUAL,'PATCH',{...scope,id:'eq.'+id,revision:'eq.'+oldRevision},{...body,revision:randomUUID()});
      const rows=await virtualList(),used=new Set(rows.map(row=>row.slot));
      if(rows.some(row=>row.id===id))throw fail('conflict',409);
      let slot=1;while(used.has(slot))slot++;
      if(slot>MAX_VIRTUAL)throw fail('capacity',409);
      return one(VIRTUAL,'POST',{}, {...body,id,user_id:subject,slot,revision:randomUUID()});
    },
    removeVirtual(id,oldRevision){return one(VIRTUAL,'DELETE',{...scope,id:'eq.'+id,revision:'eq.'+oldRevision});},
    async readPreferences(){
      const rows=await call(PROFILE,'GET',{...scope,limit:'2'});
      if(rows.length>1)throw fail('storage_unavailable',503);
      return rows[0]||null;
    },
    savePreferences(value,oldRevision){
      const body={display_name:value.displayName,risk_level:value.riskLevel,capital:value.capital,revision:randomUUID()};
      return oldRevision===null?one(PROFILE,'POST',{}, {...body,user_id:subject}):
        one(PROFILE,'PATCH',{...scope,revision:'eq.'+oldRevision},body);
    },
    async readPaper(){return (await list()).map(({slot,...row})=>row);},
    async openPaper(value){
      const rows=await list(),used=new Set(rows.map(row=>row.slot));
      if(rows.some(row=>row.id===value.id))throw fail('conflict',409);
      let slot=1;while(used.has(slot))slot++;
      if(slot>MAX_PAPER)throw fail('capacity',409);
      return one(PAPER,'POST',{}, {user_id:subject,id:value.id,slot,symbol:value.symbol,quantity:value.quantity,entry_price:value.entryPrice});
    },
    closePaper(value){
      return one(PAPER,'PATCH',{...scope,id:'eq.'+value.id,revision:'eq.'+value.revision,closed_at:'is.null'},
        {exit_price:value.exitPrice,closed_at:new Date().toISOString(),revision:randomUUID()});
    },
  };
}
module.exports={personalRepository};
