import { isTrustedApiRequest } from './apiTrust';

const scriptUrl = ['javascript', 'alert(1)'].join(':');
const own = 'https://research.example/portfolio';
const check = (url, page = own, dev = false) =>
  isTrustedApiRequest({ url }, page, dev, config => config.url);

test.each(['/api', '/api/today?profile=fixture', 'https://research.example/api/market', '//research.example/api/'])(
  'allows trusted API request %s', url => expect(check(url)).toBe(true)
);
test.each([
  '/api-evil', '/apiary/read', '/assets/api/read', '/api/../settings',
  'https://other.example/api/today', '//other.example/api/read',
  'https://research.example.evil/api/read', 'http://research.example/api/read',
  'https://research.example:444/api/read', 'https://user:pass@research.example/api/read',
  'https://other.example/?next=/api/read', scriptUrl, '', 'http://[bad'
])('rejects untrusted API request %s', url => expect(check(url)).toBe(false));

test('only the existing loopback development API may cross origins', () => {
  expect(check('http://localhost:5000/api/today', 'http://localhost:3000/', true)).toBe(true);
  expect(check('http://127.0.0.1:5000/api/today', 'http://localhost:3000/', true)).toBe(true);
  expect(check('http://localhost:5000/api/today', 'http://localhost:3000/', false)).toBe(false);
  expect(check('http://localhost:5000/api/today', own, true)).toBe(false);
  expect(check('http://localhost:5001/api/today', 'http://localhost:3000/', true)).toBe(false);
  expect(check('http://other.example:5000/api/today', 'http://localhost:3000/', true)).toBe(false);
});

test('uses the resolved Axios URI rather than the raw config URL; fails closed', () => {
  const config = { url: '/api/today', baseURL: 'https://other.example' };
  expect(isTrustedApiRequest(config, own, false, () => 'https://other.example/api/today')).toBe(false);
  expect(isTrustedApiRequest(config, own, false, () => 'https://research.example/api/today')).toBe(true);
  expect(isTrustedApiRequest(config, own, false, () => { throw new Error('bad URL'); })).toBe(false);
  expect(isTrustedApiRequest(undefined, own, false, () => '/api/today')).toBe(false);
});
