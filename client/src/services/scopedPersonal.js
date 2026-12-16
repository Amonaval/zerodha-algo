import { accountApi } from '../account/api';
import { ensureCurrent } from './privateQuery';
import { readBrowserProfile,changeBrowserPersonal } from './browserWorkspace';

export async function readPersonal(feature,{subject,signal,mode}){
  if(!['preferences','paper','virtual'].includes(feature)||!['browser','account'].includes(mode))throw new Error('Invalid personal scope');
  if(mode==='browser'){
    const data=await readBrowserProfile(subject);
    return feature==='preferences'?{profile:data.preferences}:{rows:data[feature]};
  }
  const data=await accountApi[feature](subject,signal);
  if(feature==='paper'&&(!Array.isArray(data.rows)||data.rows.length>100))throw new Error('Paper records unavailable');
  if(feature==='virtual'&&(!Array.isArray(data.rows)||data.rows.length>10))throw new Error('Virtual portfolios unavailable');
  if(feature==='preferences'&&!Object.hasOwn(data,'profile'))throw new Error('Preferences unavailable');
  return data;
}
export async function writePersonal(scope,feature,action,body){
  ensureCurrent(scope);
  if(scope.mode==='browser')await changeBrowserPersonal(scope.subject,feature,action,body);
  else if(scope.mode==='account')await accountApi.workspaceAction(scope.subject,feature+'/'+action,body);
  else throw new Error('Invalid personal scope');
  ensureCurrent(scope);
  return readPersonal(feature,scope);
}
export function paperRealized(rows){
  const units=value=>{
    if(typeof value!=='string'||!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/.test(value))throw new Error('Invalid decimal');
    const [whole,fraction='']=value.split('.');
    return BigInt(whole)*10000n+BigInt(fraction.padEnd(4,'0'));
  };
  const total=rows.filter(row=>row.closedAt!==null).reduce((sum,row)=>sum+units(row.quantity)*(units(row.exitPrice)-units(row.entryPrice)),0n);
  const negative=total<0n;
  const cents=((negative?-total:total)+500000n)/1000000n;
  return (negative&&cents>0n?'-':'')+(cents/100n).toLocaleString('en-IN')+'.'+(cents%100n).toString().padStart(2,'0');
}
