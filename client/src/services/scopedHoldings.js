import { accountApi } from '../account/api';
import { ensureCurrent } from './privateQuery';
import { readBrowserProfile,changeBrowserProfile } from './browserWorkspace';

export async function readScopedHoldings(subject,signal,mode){
  if(!['browser','account'].includes(mode))throw new Error('Invalid workspace scope');
  const rows=mode==='browser'?(await readBrowserProfile(subject)).holdings:(await accountApi.holdings(subject,signal)).rows;
  if(!Array.isArray(rows)||rows.length>100||new Set(rows.map(row=>row.symbol)).size!==rows.length)throw new Error('Holdings unavailable');
  return rows.map(row=>({...row,qty:row.quantity}));
}
export async function writeScopedHolding(scope,action,body){
  ensureCurrent(scope);
  if(scope.mode==='browser')await changeBrowserProfile(scope.subject,'holdings',action,body);
  else if(scope.mode==='account')await accountApi.workspaceAction(scope.subject,'holdings/'+action,body);
  else throw new Error('Invalid workspace scope');
  ensureCurrent(scope);
  try{return await readScopedHoldings(scope.subject,undefined,scope.mode);}
  catch{throw new Error('saved_refresh_failed');}
}
// Exact integer arithmetic in 1e-8 rupee units; never use market value as cost.
export function recordedCost(rows){
  const units=value=>{
    if(typeof value!=='string'||!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/.test(value))throw new Error('Invalid decimal');
    const [whole,fraction='']=value.split('.');
    return BigInt(whole)*10000n+BigInt(fraction.padEnd(4,'0'));
  };
  const total=rows.reduce((sum,row)=>sum+units(row.quantity)*units(row.avgPrice),0n);
  const cents=(total+500000n)/1000000n;
  return (cents/100n).toLocaleString('en-IN')+'.'+(cents%100n).toString().padStart(2,'0');
}
