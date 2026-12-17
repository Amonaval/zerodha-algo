import {sessionSignal,refreshIdentity} from '../services/lifecycle';
const BASE = '/api/account';
async function call(path, body, workspaceSession, signal) {
  const lifetime=sessionSignal();
  const response = await fetch(BASE + path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin', cache: 'no-store', redirect: 'error',
    signal: sessionSignal(AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(10000)])),
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(workspaceSession ? { 'x-workspace-session': workspaceSession } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    if (workspaceSession) {
      const error = await response.json().catch(() => ({}));
      if(!lifetime.aborted && (response.status===401 || error.code==='workspace_session_changed')) refreshIdentity();
      throw new Error(['broker_approval_required','admin_forbidden'].includes(error.code) ? error.code : response.status === 401 || response.status === 403 ? 'signed_out' : error.code || 'unavailable');
    }
    const error=await response.json().catch(()=>({}));
    throw new Error(response.status===401?'signed_out': ['auth_unconfigured','identity_unavailable','wrong_origin','verified_account_required'].includes(error.code)?error.code:'unavailable');
  }
  const result=await response.json();
  lifetime.throwIfAborted();
  return result;
}
export const accountApi = {
  config: () => call('/config'),
  identity: () => call('/identity'),
  session: () => call('/session'),
  password: (email, password) => call('/password', { email, password }),
  email: email => call('/email', { email }),
  register:email=>call('/register',{email}),
  verify: code => call('/email/verify', { code }),
  google: () => call('/google', {}),
  recover: email => call('/recovery', { email }),
  recoveryStatus: () => call('/recovery/status'),
  updatePassword: password => call('/recovery/update', { password }),
  admin: session => call('/admin', undefined, session),
  controls: (session,signal) => call('/control-center',undefined,session,signal),
  saveControls: (session,body) => call('/control-center',body,session),
  diagnostics: session=>call('/control-center/diagnostics',undefined,session),
  accessRegistry: session=>call('/control-center/access',undefined,session),
  accessAction: (session,body)=>call('/control-center/access',body,session),
  brokerStatus: (session,signal) => call('/workspace/broker/status',undefined,session,signal),
  brokerActivity: (session,signal) => call('/workspace/broker/activity',{},session,signal),
  brokerHoldings: (session,signal) => call('/workspace/broker/holdings',{},session,signal),
  workspace: (session,signal) => call('/workspace', undefined, session,signal),
  preferences: (session,signal) => call('/workspace/preferences',undefined,session,signal),
  rules: (session,signal) => call('/workspace/rules',undefined,session,signal),
  virtual: (session,signal) => call('/workspace/virtual',undefined,session,signal),
  paper: (session,signal) => call('/workspace/paper',undefined,session,signal),
  holdings: (session,signal) => call('/workspace/holdings',undefined,session,signal),
  watchlist: (session, signal) => call('/workspace/watchlist', undefined, session, signal),
  workspaceAction: (session, action, body) => call('/workspace/' + action, body, session),
  signOut: () => call('/sign-out', {}),
};
