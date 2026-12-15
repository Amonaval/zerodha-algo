// Only these public values may cross the browser build boundary.
export const PUBLIC_ENV_KEYS = ['VITE_API_URL','VITE_SOCKET_URL','VITE_APP_NAME','VITE_FEEDBACK_URL','REACT_APP_API_URL','REACT_APP_SOCKET_URL','REACT_APP_NAME','REACT_APP_FEEDBACK_URL'];

function publicURL(value, protocols, field) {
  if (typeof value !== 'string' || value.trim() !== value || /[\u0000-\u001f\u007f]/.test(value)) throw new Error('Invalid public '+field);
  let url;
  try { url = new URL(value); } catch { throw new Error('Invalid public '+field); }
  if (!protocols.includes(url.protocol) || !url.hostname || url.username || url.password) throw new Error('Invalid public '+field);
  return url;
}
export function resolvePublicEnv(values) {
  const pick=(modern,legacy)=>values[modern] ?? values[legacy] ?? '';
  const api=pick('VITE_API_URL','REACT_APP_API_URL');
  let apiOrigin='';
  if (api && !['/','/api','/api/'].includes(api)) {
    const url=publicURL(api,['http:','https:'],'API URL');
    if (!['/','/api','/api/'].includes(url.pathname) || url.search || url.hash) throw new Error('Invalid public API path');
    apiOrigin=url.origin;
  }
  const socket=pick('VITE_SOCKET_URL','REACT_APP_SOCKET_URL');
  if(socket)publicURL(socket,['http:','https:','ws:','wss:'],'socket URL');
  const feedback=pick('VITE_FEEDBACK_URL','REACT_APP_FEEDBACK_URL');
  if(feedback)publicURL(feedback,['http:','https:'],'feedback URL');
  return {
    __EQUITYSAAR_API_BASE__:apiOrigin+'/api',
    __EQUITYSAAR_API_ORIGIN__:apiOrigin,
    __EQUITYSAAR_SOCKET_URL__:socket,
    __EQUITYSAAR_NAME__:pick('VITE_APP_NAME','REACT_APP_NAME'),
    __EQUITYSAAR_FEEDBACK_URL__:feedback,
  };
}
