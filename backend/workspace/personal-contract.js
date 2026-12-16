'use strict';
const {exactObject,symbol,decimal,revision,fail}=require('./contract');
const MAX_PAPER=100;
const risks=['CONSERVATIVE','MODERATE','AGGRESSIVE'];
function profile(value){
  exactObject(value,['displayName','riskLevel','capital']);
  if(typeof value.displayName!=='string'||value.displayName!==value.displayName.trim()||value.displayName.length<1||value.displayName.length>60||Array.from(value.displayName).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127)||!risks.includes(value.riskLevel))throw fail('invalid_input');
  return {displayName:value.displayName,riskLevel:value.riskLevel,capital:decimal(value.capital)};
}
function paperEntry(value){
  exactObject(value,['id','symbol','quantity','entryPrice']);
  return {id:revision(value.id),symbol:symbol(value.symbol),quantity:decimal(value.quantity),entryPrice:decimal(value.entryPrice)};
}
function paperClose(value){
  exactObject(value,['id','revision','exitPrice']);
  return {id:revision(value.id),revision:revision(value.revision),exitPrice:decimal(value.exitPrice)};
}
function paperRow(value){
  const entry=paperEntry({id:value.id,symbol:value.symbol,quantity:value.quantity,entryPrice:value.entryPrice});
  const timestamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
  const openedAt=timestamp(value.openedAt),closedAt=value.closedAt===null?null:timestamp(value.closedAt);
  if(!openedAt||(value.closedAt!==null&&!closedAt)||(closedAt&&closedAt<openedAt)||(closedAt===null)!==(value.exitPrice===null))throw fail('invalid_input');
  return {...entry,revision:revision(value.revision),openedAt,closedAt,exitPrice:value.exitPrice===null?null:decimal(value.exitPrice)};
}
module.exports={MAX_PAPER,profile,paperEntry,paperClose,paperRow};
