const BASE = '/api/account';
async function call(path, body, workspaceSession, signal) {
  const response = await fetch(BASE + path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin', cache: 'no-store', redirect: 'error',
    signal: signal ? AbortSignal.any([signal,AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(workspaceSession ? { 'x-workspace-session': workspaceSession } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    if (workspaceSession) {
      const error = await response.json().catch(() => ({}));
      throw new Error(['broker_approval_required','admin_forbidden'].includes(error.code) ? error.code : response.status === 401 || response.status === 403 ? 'signed_out' : error.code || 'unavailable');
    }
    throw new Error(response.status === 401 ? 'signed_out' : 'unavailable');
  }
  return response.json();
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
