import {sessionSignal} from '../services/lifecycle';
import {selectedBrowserProfile,readBrowserProfile} from './browserWorkspace';
import {ensureCurrent} from './privateQuery';
const disabled={available:false,synthetic:false,state:'approval_required',reason:'guest_disabled'};
async function call(profile,action,signal){
  if(selectedBrowserProfile()!==profile)throw Error('workspace_session_changed');
  const status=action==='status';
  const response=await fetch('/api/account/guest-broker/'+action,{method:status?'GET':'POST',credentials:'same-origin',redirect:'error',cache:'no-store',
    headers:{'x-browser-profile':profile,...(status?{}:{'Content-Type':'application/json'})},
    ...(status?{}:{body:'{}'}),signal: sessionSignal(AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(10000)]))});
  if(selectedBrowserProfile()!==profile)throw Error('workspace_session_changed');
  if(!response.ok){
    if(status&&response.status===404)return disabled;
    const error=await response.json().catch(()=>({}));
    throw Error(error.code==='identity_conflict'?'workspace_session_changed':error.code||'unavailable');
  }
  const result=await response.json();
  // Guest route is fixture-only; never accept a real-broker session.
  if(result.available===true&&result.synthetic!==true)throw Error('Invalid guest demo');
  return result;
}
export async function readGuestBroker({subject,signal,mode}){
  if(mode!=='browser')throw Error('Invalid scope');
  const profile=await readBrowserProfile(subject);
  let brokerStatus;
  try{brokerStatus=await call(subject,'status',signal);}
  catch(error){if(signal?.aborted||error.message==='workspace_session_changed')throw error;brokerStatus={...disabled,state:'unavailable',reason:'status_unavailable'};}
  return {holdings:profile.holdings,brokerStatus};
}
export async function guestBrokerAction(scope,session,action){
  ensureCurrent(scope);
  if(scope.mode!=='browser'||session!==scope.subject||!['broker/start','broker/holdings','broker/disconnect'].includes(action))throw Error('Invalid guest action');
  const result=await call(session,action.slice(7));
  ensureCurrent(scope);
  return result;
}
