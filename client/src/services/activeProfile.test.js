import axios from 'axios';
import { setActiveProfile, clearActiveProfile, getActiveProfile, subscribeSessionInvalidation } from './activeProfile';

afterEach(() => { clearActiveProfile(); localStorage.clear(); });

function pendingAdapter() {
  let resolve, reject, config;
  const adapter = vi.fn(request => {
    config = request;
    return new Promise((res, rej) => { resolve = res; reject = rej; });
  });
  return {
    adapter,
    succeed(data) { resolve({ data, config, status: 200, statusText: 'OK', headers: {} }); },
    fail() { reject(new axios.AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, null, {
      config, status: 401, statusText: 'Unauthorized', headers: {}, data: { code: 'profile_auth' },
    })); },
    get config() { return config; },
  };
}

test('actual Axios transport rejects a stale successful private response', async () => {
  setActiveProfile('fixture-a', 'token-a');
  const pending = pendingAdapter();
  const result = axios.get('/api/today', { adapter: pending.adapter }).catch(error => error);
  expect(pending.config.headers.get('X-Profile')).toBe('fixture-a');
  setActiveProfile('fixture-b', 'token-b');
  pending.succeed({ private: 'fixture-a' });
  expect(axios.isCancel(await result)).toBe(true);
  expect(getActiveProfile()).toBe('fixture-b');
});

test('late authentication failure cannot sign out the replacement session', async () => {
  setActiveProfile('fixture-a', 'token-a');
  const pending = pendingAdapter();
  const result = axios.get('/api/today', { adapter: pending.adapter }).catch(error => error);
  setActiveProfile('fixture-b', 'token-b');
  pending.fail();
  expect(axios.isCancel(await result)).toBe(true);
  expect(getActiveProfile()).toBe('fixture-b');
  expect(localStorage.getItem('profileToken')).toBe('token-b');
});

test('logout synchronously notifies private cache owners', () => {
  setActiveProfile('fixture-a', 'token-a');
  const listener = vi.fn();
  const unsubscribe = subscribeSessionInvalidation(listener);
  clearActiveProfile();
  expect(listener).toHaveBeenCalledTimes(1);
  unsubscribe();
  setActiveProfile('fixture-b', 'token-b');
  expect(listener).toHaveBeenCalledTimes(1);
});
