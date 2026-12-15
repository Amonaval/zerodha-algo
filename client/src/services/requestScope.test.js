import { createRequestScope } from './requestScope';

test('old responses are rejected after logout and same-identity re-login', () => {
  let identity = { profile: 'fixture-a', token: 'fixture-token' };
  const scope = createRequestScope(() => identity);
  const old = {};
  scope.capture(old);
  expect(scope.isCurrent(old)).toBe(true);
  scope.invalidate();
  identity = { profile: null, token: null };
  expect(scope.isCurrent(old)).toBe(false);
  scope.invalidate();
  identity = { profile: 'fixture-a', token: 'fixture-token' };
  expect(scope.isCurrent(old)).toBe(false);
  const fresh = {};
  scope.capture(fresh);
  expect(scope.isCurrent(fresh)).toBe(true);
});

test('cross-tab identity changes and token rotation invalidate captured requests', () => {
  let identity = { profile: 'fixture-a', token: 'one' };
  const scope = createRequestScope(() => identity);
  const old = {};
  scope.capture(old);
  identity = { profile: 'fixture-a', token: 'two' };
  expect(scope.isCurrent(old)).toBe(false);
  identity = { profile: 'fixture-b', token: 'one' };
  expect(scope.isCurrent(old)).toBe(false);
  expect(scope.isCurrent({})).toBe(true);
  expect(scope.isCurrent(undefined)).toBe(true);
});
