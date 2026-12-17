'use strict';
const {auditedRequest}=require('../utils/provider-audit');

// Narrow Supabase Auth HTTP adapter. No privileged key, no data API.
// Official Auth API and auth-js GoTrueClient are the protocol references.
function createProvider(env = process.env, request = fetch) {
  const closed=env.HOSTED_AUTH_REGISTRATION_CLOSED_ACK==='true';
  const open=env.HOSTED_AUTH_REGISTRATION_OPEN_ACK==='true';
  if(env.HOSTED_AUTH_ENABLED!=='true'||closed===open)return null;
  const url = env.HOSTED_AUTH_URL || '';
  const key = env.HOSTED_AUTH_PUBLISHABLE_KEY || '';
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return null;
  const base = url + '/auth/v1';
  async function call(path, { body, token, method = 'POST' } = {}) {
    const operation=method+':'+path.split('?')[0].replaceAll('/','-');
    const response = await auditedRequest('supabase',operation,()=>request(base + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { apikey: key, 'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }));
    if (!response.ok) return { error: { status: response.status } };
    return { data: response.status === 204 || path === '/logout?scope=local' ? null : await response.json() };
  }
  return Object.freeze({
    registration:open&&env.HOSTED_AUTH_EMAIL==='true',
    google: env.HOSTED_AUTH_GOOGLE === 'true',
    email: env.HOSTED_AUTH_EMAIL === 'true',
    password: env.HOSTED_AUTH_PASSWORD === 'true',
    recovery: env.HOSTED_AUTH_PASSWORD === 'true',
    recover(email, challenge, callback) {
      return call('/recover?' + new URLSearchParams({ redirect_to: callback }), {
        body: { email, code_challenge: challenge, code_challenge_method: 's256' },
      });
    },
    updatePassword(token, password) { return call('/user', { method: 'PUT', token, body: { password } }); },
    revokeAll(token) { return call('/logout?scope=global', { token }); },
    signInPassword(email, password) { return call('/token?grant_type=password', { body: { email, password } }); },
    googleUrl(challenge, callback) {
      return base + '/authorize?' + new URLSearchParams({
        provider: 'google', redirect_to: callback, code_challenge: challenge, code_challenge_method: 's256',
      });
    },
    sendEmail(email,createAccount=false) { return call('/otp', { body: { email, create_user:open&&env.HOSTED_AUTH_EMAIL==='true'&&createAccount===true } }); },
    verifyEmail(email, token) { return call('/verify', { body: { email, token, type: 'email' } }); },
    exchange(code, verifier) { return call('/token?grant_type=pkce', { body: { auth_code: code, code_verifier: verifier } }); },
    async getUser(token) {
      const result = await call('/user', { method: 'GET', token });
      return result.error ? result : { data: { user: result.data } };
    },
    logout(token) { return call('/logout?scope=local', { token }); },
  });
}
module.exports = { createProvider };
