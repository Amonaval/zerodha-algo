'use strict';
const {randomUUID}=require('node:crypto');
const {fail,revision}=require('./contract');
const {RULE_CAP,validateRule,validateRules}=require('./rules-contract.mjs');
function rulesRepository({url,key,request,subject,token}){
  const table='es_saved_rules',scope={user_id:'eq.'+subject};
  async function call(method,filters={},body){
    let response;
    try{
      response=await request(url+'/rest/v1/'+table+'?'+new URLSearchParams({select:'user_id,id,kind,slot,definition,revision',...filters}),{
        method,redirect:'error',signal:AbortSignal.timeout(5000),
        headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'},
        ...(body===undefined?{}:{body:JSON.stringify(body)})});
    }catch{throw fail('storage_unavailable',503);}
    if(response.status===409)throw fail('conflict',409);
    if(response.status===401||response.status===403)throw fail('authentication_required',401);
    if(!response.ok){
      // Do not expose PostgREST details. A missing relation is actionable,
      // unlike a transport failure or a rejected owner-scoped record.
      const detail=await response.json().catch(()=>null);
      if(['PGRST205','42P01'].includes(detail?.code))throw fail('rules_storage_not_configured',503);
      throw fail('storage_unavailable',503);
    }
    try{
      const rows=await response.json();
      if(!Array.isArray(rows)||rows.length>RULE_CAP*2)throw Error('rows');
      const result=rows.map(row=>{
        const value=validateRule(row.definition);
        if(row.user_id!==subject||row.id!==value.id||row.kind!==value.kind||!Number.isInteger(row.slot)||row.slot<1||row.slot>RULE_CAP)throw Error('scope');
        return {...value,revision:revision(row.revision),slot:row.slot};
      });
      if(new Set(result.map(row=>row.kind+':'+row.slot)).size!==result.length)throw Error('slot');
      validateRules(result.map(({revision:_,slot,...row})=>row));
      return result;
    }catch{throw fail('storage_unavailable',503);}
  }
  const list=()=>call('GET',{...scope,order:'kind.asc,slot.asc',limit:String(RULE_CAP*2+1)});
  async function one(method,filters,body){
    const rows=await call(method,filters,body);
    if(rows.length!==1)throw fail('conflict',409);
    return rows[0];
  }
  return {
    async readRules(){return (await list()).map(({slot,...row})=>row);},
    async saveRule(value,old){
      const filters={...scope,id:'eq.'+value.id,kind:'eq.'+value.kind,revision:'eq.'+old};
      if(old!==null)return one('PATCH',filters,{definition:value,revision:randomUUID()});
      const rows=await list();
      if(rows.some(row=>row.id===value.id))throw fail('conflict',409);
      const used=new Set(rows.filter(row=>row.kind===value.kind).map(row=>row.slot));
      let slot=1;while(used.has(slot))slot++;
      if(slot>RULE_CAP)throw fail('capacity',409);
      return one('POST',{}, {user_id:subject,id:value.id,kind:value.kind,slot,definition:value,revision:randomUUID()});
    },
    removeRule(id,old){return one('DELETE',{...scope,id:'eq.'+id,revision:'eq.'+old});}
  };
}
module.exports={rulesRepository};
