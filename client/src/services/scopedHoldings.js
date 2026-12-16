import {units,rupees} from '../account/portfolioCostMath';
import api from './api.service';
import { accountApi } from '../account/api';
import { ensureCurrent } from './privateQuery';
import { readBrowserProfile,changeBrowserProfile } from './browserWorkspace';

function legacyRows(data){
  if(!Array.isArray(data.holdings))throw Error('Holdings unavailable');
  return data.holdings.map(row=>({...row,quantity:String(row.qty),avgPrice:String(row.avgPrice)}));
}
export async function readScopedHoldings(subject,signal,mode){
  if(['demo','live'].includes(mode)){
    const {data}=await api.get('/portfolio/holdings',{profile:subject},{signal});
    return legacyRows(data);
  }
  if(!['browser','account'].includes(mode))throw new Error('Invalid workspace scope');
  const rows=mode==='browser'?(await readBrowserProfile(subject)).holdings:(await accountApi.holdings(subject,signal)).rows;
  if(!Array.isArray(rows)||rows.length>100||new Set(rows.map(row=>row.symbol)).size!==rows.length)throw new Error('Holdings unavailable');
  return rows.map(row=>({...row,qty:row.quantity}));
}
export async function writeScopedHolding(scope,action,body){
  ensureCurrent(scope);
  if(['demo','live'].includes(scope.mode)){
    const profile=scope.subject;
    if(action!=='remove'&&(!units(body.quantity)||!units(body.avgPrice)))throw Error('invalid_decimal');
    const result=action==='remove'?
      await api.delete('/portfolio/holdings/'+encodeURIComponent(body.symbol)+'?profile='+encodeURIComponent(profile)+'&revision='+encodeURIComponent(body.revision)):
      await api.post('/portfolio/holdings',{profile,symbol:body.symbol,qty:Number(body.quantity),avgPrice:Number(body.avgPrice),...(action==='update'?{revision:body.revision}:{})});
    ensureCurrent(scope);
    return legacyRows(result.data);
  }else if(scope.mode==='browser')await changeBrowserProfile(scope.subject,'holdings',action,body);
  else if(scope.mode==='account')await accountApi.workspaceAction(scope.subject,'holdings/'+action,body);
  else throw new Error('Invalid workspace scope');
  ensureCurrent(scope);
  try{return await readScopedHoldings(scope.subject,undefined,scope.mode);}
  catch{throw new Error('saved_refresh_failed');}
}
// Exact integer arithmetic in 1e-8 rupee units; never use market value as cost.
export function recordedCost(rows){
  const total=rows.reduce((sum,row)=>{
    const quantity=units(row.quantity),price=units(row.avgPrice);
    if(!quantity||!price)throw Error('Invalid decimal');
    return sum+quantity*price;
  },0n);
  return rupees(total).slice(1);
}
