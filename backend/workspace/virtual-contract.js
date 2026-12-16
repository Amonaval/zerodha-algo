'use strict';
const {holding,decimal,revision,exactObject,fail}=require('./contract');
const MAX_VIRTUAL=10;
function observation(value){
  exactObject(value,['date','value']);
  const date=value.date;
  if(typeof date!=='string'||!/^(?:19|20)\d{2}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw fail('invalid_input');
  return {date,value:decimal(value.value)};
}
function virtualPortfolio(value){
  exactObject(value,['id','name','positions','observations']);
  if(typeof value.name!=='string'||value.name!==value.name.trim()||value.name.length<1||value.name.length>60||Array.from(value.name).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127))throw fail('invalid_input');
  if(!Array.isArray(value.positions)||value.positions.length>25||!Array.isArray(value.observations)||value.observations.length>60)throw fail('capacity',409);
  const positions=value.positions.map(holding),observations=value.observations.map(observation);
  if(new Set(positions.map(x=>x.symbol)).size!==positions.length||new Set(observations.map(x=>x.date)).size!==observations.length)throw fail('invalid_rows');
  return {id:revision(value.id),name:value.name,positions:positions.sort((a,b)=>a.symbol.localeCompare(b.symbol)),observations:observations.sort((a,b)=>a.date.localeCompare(b.date))};
}
module.exports={MAX_VIRTUAL,virtualPortfolio};
