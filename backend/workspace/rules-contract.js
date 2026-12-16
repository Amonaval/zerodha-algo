'use strict';
const {fail}=require('./contract');
const invalid=()=>fail('invalid_input');
const RULE_CAP=20;
const RULE_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const RULE_SYMBOL=/^[A-Z0-9&-]{1,20}$/;
const RULE_DECIMAL=/^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/;
const ALERT_CONDITIONS=['price_above','price_below','volume_spike','buyer_imbalance'];
const STRATEGY_CONDITIONS=[...ALERT_CONDITIONS,'rsi_above','rsi_below'];
const exactKeys=(value,keys)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const numberValid=(value,max=100000000)=>typeof value==='string'&&RULE_DECIMAL.test(value)&&Number(value)>0&&Number(value)<=max;
function validateRule(value){
  const common=['id','kind','name','symbol','exchange','condition','threshold'];
  const alert=value?.kind==='alert';
  if(!alert&&value?.kind!=='strategy')throw invalid();
  if(!exactKeys(value,[...common,...(alert?['enabled']:['quantity','stopLoss','takeProfit'])]))throw invalid();
  if(typeof value.id!=='string'||!RULE_ID.test(value.id)||typeof value.name!=='string'||value.name!==value.name.trim()||value.name.length<1||value.name.length>60||Array.from(value.name).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127)||typeof value.symbol!=='string'||!RULE_SYMBOL.test(value.symbol)||!['NSE','BSE'].includes(value.exchange))throw invalid();
  if(!(alert?ALERT_CONDITIONS:STRATEGY_CONDITIONS).includes(value.condition))throw invalid();
  const percent=['buyer_imbalance','rsi_above','rsi_below'].includes(value.condition);
  if(!numberValid(value.threshold,percent?100:100000000))throw invalid();
  if(value.condition==='volume_spike'&&!/^[1-9]\d{0,8}$/.test(value.threshold))throw invalid();
  const result=Object.fromEntries(common.map(key=>[key,value[key]]));
  if(alert){
    if(typeof value.enabled!=='boolean')throw invalid();
    return {...result,enabled:value.enabled};
  }
  if(!numberValid(value.quantity)||!numberValid(value.stopLoss,100)||!numberValid(value.takeProfit,100))throw invalid();
  return {...result,quantity:value.quantity,stopLoss:value.stopLoss,takeProfit:value.takeProfit};
}
function validateRules(rows){
  if(!Array.isArray(rows)||rows.length>RULE_CAP*2)throw invalid();
  const clean=rows.map(validateRule);
  if(new Set(clean.map(row=>row.id)).size!==clean.length||['alert','strategy'].some(kind=>clean.filter(row=>row.kind===kind).length>RULE_CAP))throw invalid();
  return clean.sort((a,b)=>a.id.localeCompare(b.id));
}

module.exports={RULE_CAP,validateRule,validateRules};
