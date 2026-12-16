import { sessionSignal, cancelSession, refreshIdentity } from './lifecycle';
import axios from 'axios';
import { isTrustedApiRequest } from './apiTrust';
import { createRequestScope } from './requestScope';
import { hasAccountMarker } from './identityMarker';
import { selectedBrowserProfile } from './browserWorkspace';

// Active profile for this browser (localStorage).
// Never assume the workstation owner's identity on a fresh browser.
// The per-profile secret token (issued at sign-up) is sent on every API call; the server enforces it
// in production, so choosing a name here is NOT authentication.
export const getActiveProfile = () => {
  if (hasAccountMarker()||selectedBrowserProfile()) return null;
  const stored = localStorage.getItem('activeProfile');
  if (stored) return stored;
  return null;
};
const requestScope = createRequestScope(() => ({ profile: getActiveProfile(), token: localStorage.getItem('profileToken') }));

const invalidationListeners = new Set();
export function subscribeSessionInvalidation(listener) {
  invalidationListeners.add(listener);
  return () => { invalidationListeners.delete(listener); };
}
export function invalidateActiveRequests() {
  requestScope.invalidate();
  cancelSession();
  for (const listener of invalidationListeners) listener();
}

export const setActiveProfile = (name, token) => {
  invalidateActiveRequests();
  localStorage.setItem('activeProfile', name);
  if (token) localStorage.setItem('profileToken', token); else localStorage.removeItem('profileToken');
  localStorage.removeItem('signedOut');
};
export const clearActiveProfile = () => {
  invalidateActiveRequests();
  localStorage.removeItem('activeProfile');
  localStorage.removeItem('profileToken');
  localStorage.setItem('signedOut', '1');
};

// Attach the token to our own API calls only; sign out if the server says the token is no longer valid.
const trustedRequest = config => isTrustedApiRequest(
  config, window.location.href, !import.meta.env.PROD, request => axios.getUri(request)
);
axios.interceptors.request.use((config) => {
  if (!trustedRequest(config)) return config;
  if (hasAccountMarker()||selectedBrowserProfile()) throw new axios.CanceledError('Legacy access is not active');
  requestScope.capture(config);
  config.signal = sessionSignal(config.signal);
  const token = localStorage.getItem('profileToken');
  if (token) {
    config.headers = config.headers || {};
    const mode=localStorage.getItem('demoMode');
    if(mode!==null)config.headers['X-Data-Mode']=mode==='true'?'demo':'live';
    config.headers['X-Profile-Token'] = token;
    config.headers['X-Profile'] = localStorage.getItem('activeProfile') || '';
  }
  return config;
}, error => { throw error; }, { synchronous: true });
axios.interceptors.response.use(r => {
  if (!requestScope.isCurrent(r.config)) throw new axios.CanceledError('Session changed');
  return r;
}, (err) => {
  if (!requestScope.isCurrent(err.config)) return Promise.reject(new axios.CanceledError('Session changed'));
  if (err.response?.status===409 && err.response.data?.code==='mode_changed' && trustedRequest(err.config)) refreshIdentity();
  if (err.response?.status === 401 && err.response?.data?.code === 'profile_auth' && trustedRequest(err.config) && localStorage.getItem('activeProfile')) {
    clearActiveProfile();
    refreshIdentity('/');
  }
  return Promise.reject(err);
});
