import axios from 'axios';
import { isTrustedApiRequest } from './apiTrust';

// Active profile for this browser (localStorage).
// Dev builds fall back to 'amol' until you sign out; production builds always require sign-in.
// The per-profile secret token (issued at sign-up) is sent on every API call; the server enforces it
// in production, so choosing a name here is NOT authentication.
export const getActiveProfile = () => {
  const stored = localStorage.getItem('activeProfile');
  if (stored) return stored;
  if (process.env.NODE_ENV !== 'production' && !localStorage.getItem('signedOut')) return 'amol';
  return null;
};
export const setActiveProfile = (name, token) => {
  localStorage.setItem('activeProfile', name);
  if (token) localStorage.setItem('profileToken', token); else localStorage.removeItem('profileToken');
  localStorage.removeItem('signedOut');
};
export const clearActiveProfile = () => {
  localStorage.removeItem('activeProfile');
  localStorage.removeItem('profileToken');
  localStorage.setItem('signedOut', '1');
};

// Attach the token to our own API calls only; sign out if the server says the token is no longer valid.
const trustedRequest = config => isTrustedApiRequest(
  config, window.location.href, process.env.NODE_ENV !== 'production', request => axios.getUri(request)
);
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('profileToken');
  if (token && trustedRequest(config)) {
    config.headers = config.headers || {};
    config.headers['X-Profile-Token'] = token;
    config.headers['X-Profile'] = localStorage.getItem('activeProfile') || '';
  }
  return config;
});
axios.interceptors.response.use(r => r, (err) => {
  if (err.response?.status === 401 && err.response?.data?.code === 'profile_auth' && trustedRequest(err.config) && localStorage.getItem('activeProfile')) {
    clearActiveProfile();
    window.location.assign('/');
  }
  return Promise.reject(err);
});
