import api from './api.service';
import {validateRules} from './rulesContract';
import { accountApi } from '../account/api';
import { ensureCurrent } from './privateQuery';
import { readBrowserProfile,changeBrowserPersonal } from './browserWorkspace';

export async function readPersonal(feature,{subject,signal,mode}){
  if(!['preferences','paper','virtual','rules'].includes(feature)||!['browser','account','demo','live'].includes(mode))throw new Error('Invalid personal scope');
  if(mode==='browser'){
    const data=await readBrowserProfile(subject);
    return feature==='preferences'?{profile:data.preferences}:{rows:data[feature]};
  }
  const data=mode==='account'?await accountApi[feature](subject,signal):
    (await api.get('/workspace/'+feature,{profile:subject,mode},{signal})).data;
  if(feature==='rules'){
    if(!Array.isArray(data.rows))throw new Error('Rules unavailable');
    validateRules(data.rows.map(({revision,...row})=>{if(typeof revision!=='string'||!revision.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/))throw new Error('Rule revision unavailable');return row;}));
  }
  if(feature==='paper'&&(!Array.isArray(data.rows)||data.rows.length>100))throw new Error('Paper records unavailable');
  if(feature==='virtual'&&(!Array.isArray(data.rows)||data.rows.length>10))throw new Error('Virtual portfolios unavailable');
  if(feature==='preferences'&&!Object.hasOwn(data,'profile'))throw new Error('Preferences unavailable');
  return data;
}
export async function writePersonal(scope,feature,action,body){
  ensureCurrent(scope);
  if(scope.mode==='browser')await changeBrowserPersonal(scope.subject,feature,action,body);
  else if(scope.mode==='account')await accountApi.workspaceAction(scope.subject,feature+'/'+action,body);
  else if(['demo','live'].includes(scope.mode)){
    try{
      await api.post('/workspace/'+feature+'/'+action+'?mode='+scope.mode,{profile:scope.subject,change:body});
    }catch(error){throw new Error(error.response?.data?.code||'unavailable');}
  }else throw new Error('Invalid personal scope');
  ensureCurrent(scope);
  return readPersonal(feature,scope);
}
function units(value){
  if(typeof value!=='string'||!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/.test(value))throw new Error('Invalid decimal');
  const [whole,fraction='']=value.split('.');
  return BigInt(whole)*10000n+BigInt(fraction.padEnd(4,'0'));
}
function realizedUnits(row){
  return row.closedAt===null?null:units(row.quantity)*(units(row.exitPrice)-units(row.entryPrice));
}
function formatProfit(total,grouped=true){
  const negative=total<0n;
  const cents=((negative?-total:total)+500000n)/1000000n;
  const whole=cents/100n;
  return (negative&&cents>0n?'-':'')+(grouped?whole.toLocaleString('en-IN'):whole.toString())+'.'+(cents%100n).toString().padStart(2,'0');
}
export function paperRealized(rows){
  return formatProfit(rows.reduce((sum,row)=>sum+(realizedUnits(row)??0n),0n));
}
export function paperReview(rows){
  let wins=0,losses=0,flat=0,open=0,total=0n;
  for(const row of rows){
    const value=realizedUnits(row);
    if(value===null){open++;continue;}
    if(value>0n)wins++;else if(value<0n)losses++;else flat++;
    total+=value;
  }
  const completed=wins+losses+flat;
  return {wins,losses,flat,open,completed,winRate:completed?Math.round(wins/completed*100):null,grossProfit:formatProfit(total)};
}
export function filterPaper(rows,{symbol='',status='all',from='',to=''}={}){
  if(from&&to&&from>to)return [];
  return rows.filter(row=>{
    const day=row.openedAt.slice(0,10);
    if(symbol&&row.symbol!==symbol)return false;
    if(from&&day<from)return false;
    if(to&&day>to)return false;
    const pnl=realizedUnits(row);
    switch(status){
      case 'all':return true;
      case 'open':return pnl===null;
      case 'closed':return pnl!==null;
      case 'win':return pnl!==null&&pnl>0n;
      case 'loss':return pnl!==null&&pnl<0n;
      case 'flat':return pnl===0n;
      default:return false;
    }
  }).sort((a,b)=>b.openedAt.localeCompare(a.openedAt)||a.id.localeCompare(b.id));
}
// Only validated paper fields. Prevent spreadsheet interpretation of text cells,
// including negative numerical output (which is independently computed).
export function paperReviewCsv(rows){
  const quote=value=>{
    const text=String(value??'');
    return '"'+(/^[=+@\-\t\r]/.test(text)?"'"+text:text).replaceAll('"','""')+'"';
  };
  const header=['Symbol','Quantity','Entry INR','Exit INR','Opened UTC','Closed UTC','Status','Gross P&L INR'];
  return [header.map(quote).join(','),...rows.map(row=>{
    const pnl=realizedUnits(row);
    const fields=[row.symbol,row.quantity,row.entryPrice,row.exitPrice,row.openedAt,row.closedAt,pnl===null?'Open':'Closed'];
    return fields.map(quote).join(',')+','+(pnl===null?'':formatProfit(pnl,false));
  })].join('\r\n');
}

export function paperDailyOutcomes(rows){
  const totals=new Map();
  for(const row of rows){
    const value=realizedUnits(row);
    if(value===null)continue;
    const day=row.closedAt.slice(0,10);
    totals.set(day,(totals.get(day)||0n)+value);
  }
  return [...totals.entries()].sort(([a],[b])=>a.localeCompare(b)).slice(-14).map(([date,value])=>({date,profit:formatProfit(value),chartValue:Number(formatProfit(value,false))}));
}
