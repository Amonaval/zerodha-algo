const BASE = '/api/account';
async function call(path, body) {
  const response = await fetch(BASE + path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin', cache: 'no-store', redirect: 'error',
    signal: AbortSignal.timeout(10000),
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new Error(response.status === 401 ? 'signed_out' : 'unavailable');
  return response.json();
}
export const accountApi = {
  config: () => call('/config'),
  session: () => call('/session'),
  password: (email, password) => call('/password', { email, password }),
  email: email => call('/email', { email }),
  verify: code => call('/email/verify', { code }),
  google: () => call('/google', {}),
  signOut: () => call('/sign-out', {}),
};
