import {accountApi} from '../account/api';
import {readBrowserProfile} from './browserWorkspace';
import {buildToday} from '../account/todayBriefModel';
import {buildPulse} from '../account/marketPulseMath';
import {buildAttention} from '../account/attentionRules';

export function scopedResearchModel(workspace){
  const {holdings,watchlist,market=null}=workspace;
  const brief=buildToday(holdings,watchlist);
  if(!brief.available)throw new Error('Saved research universe unavailable');
  const pulse=buildPulse(holdings,brief,market);
  return {brief,pulse,attention:buildAttention(pulse),market};
}
export async function readScopedResearch({subject,mode,signal}){
  if(mode==='browser'){
    const profile=await readBrowserProfile(subject);
    return scopedResearchModel({holdings:profile.holdings,watchlist:profile.watchlist});
  }
  if(mode!=='account')throw new Error('Invalid research scope');
  return scopedResearchModel(await accountApi.workspace(subject,signal));
}
export function scanObservations(model,rule){
  const {pulse,attention}=model;
  const volume=rule==='volume';
  if(!volume&&rule!=='price')throw new Error('Unsupported observation rule');
  const evaluated=volume?attention.volumeCovered:pulse.covered;
  const rows=attention.items.filter(row=>volume?row.volumeMove:row.priceMove);
  return {rows,evaluated,total:pulse.total,complete:pulse.available&&pulse.total>0&&evaluated===pulse.total};
}
