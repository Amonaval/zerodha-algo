import { createPrivateScope, privateQueryKey, privateReadOptions, clearPrivateScope, retryPrivateRead, confirmPrivateWrite, invalidatePrivateFeatures } from './privateQuery';

const deferred = () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
};

test('deduplicates identical reads; keys isolate subjects, modes and parameters', async () => {
  const a = createPrivateScope('fixture-a', 'live');
  const b = createPrivateScope('fixture-b', 'live');
  const d = createPrivateScope('fixture-a', 'demo');
  const pending = deferred();
  const read = vi.fn(() => pending.promise);
  const options = privateReadOptions(a, 'today', { day: '2026-12-15' }, read);
  const first = a.client.fetchQuery(options);
  const second = a.client.fetchQuery(options);
  pending.resolve({ price: null, freshness: 'delayed' });
  expect(await first).toEqual(await second);
  expect(read).toHaveBeenCalledTimes(1);
  expect(a.client.getQueryData(privateQueryKey('fixture-a', 'live', 'today', { day: 'other' }))).toBeUndefined();
  expect(b.client.getQueryData(options.queryKey)).toBeUndefined();
  expect(d.client.getQueryData(options.queryKey)).toBeUndefined();
  [a,b,d].forEach(s => clearPrivateScope(s));
});

test('scope change cancels transport and prevents a late result from restoring private cache', async () => {
  const scope = createPrivateScope('fixture-a', 'demo');
  const pending = deferred();
  let signal;
  const options = privateReadOptions(scope, 'holdings', {}, context => {
    signal = context.signal;
    return pending.promise;
  });
  const read = scope.client.fetchQuery(options);
  const settled = read.catch(error => error);
  clearPrivateScope(scope);
  expect(signal.aborted).toBe(true);
  pending.resolve([{ symbol: 'PRIVATE' }]);
  expect(await settled).toBeInstanceOf(Error);
  expect(scope.client.getQueryData(options.queryKey)).toBeUndefined();
  expect(await confirmPrivateWrite(scope, 'holdings', {}, [{ symbol: 'PRIVATE' }])).toBe(false);
  expect(scope.client.getQueryCache().getAll()).toHaveLength(0);
});

test('confirmed writes replace only their own data and invalidate related reads', async () => {
  const scope = createPrivateScope('fixture-a', 'live');
  const watch = privateQueryKey(scope.subject, scope.mode, 'watchlist');
  const today = privateQueryKey(scope.subject, scope.mode, 'today');
  const other = privateQueryKey(scope.subject, scope.mode, 'portfolio');
  scope.client.setQueryData(watch, { symbols: [] });
  scope.client.setQueryData(today, { watchlistCount: 0 });
  scope.client.setQueryData(other, { price: null });
  expect(await confirmPrivateWrite(scope, 'watchlist', {}, { symbols: ['INFY'] }, ['today'])).toBe(true);
  expect(scope.client.getQueryData(watch)).toEqual({ symbols: ['INFY'] });
  expect(scope.client.getQueryState(today).isInvalidated).toBe(true);
  expect(scope.client.getQueryState(other).isInvalidated).toBe(false);
  clearPrivateScope(scope);
});

test('never retries auth, cancellation, quota, or non-transport errors', () => {
  for (const status of [400, 401, 403, 404, 429]) expect(retryPrivateRead(0, { response: { status } })).toBe(false);
  expect(retryPrivateRead(0, { code: 'ERR_CANCELED', isAxiosError: true })).toBe(false);
  expect(retryPrivateRead(0, { name: 'AbortError' })).toBe(false);
  expect(retryPrivateRead(0, new Error('invalid response'))).toBe(false);
  expect(retryPrivateRead(0, { isAxiosError: true })).toBe(true);
  expect(retryPrivateRead(0, { response: { status: 503 } })).toBe(true);
  expect(retryPrivateRead(1, { response: { status: 503 } })).toBe(false);
});

test('unknown mode fails closed before making a private request', async () => {
  const scope = createPrivateScope('fixture-a', 'unknown');
  const read = vi.fn();
  await expect(scope.client.fetchQuery(privateReadOptions(scope, 'today', {}, read))).rejects.toMatchObject({ name: 'AbortError' });
  expect(read).not.toHaveBeenCalled();
  clearPrivateScope(scope);
});

test('holding edits and transfers invalidate reconciliation for only the current identity', async () => {
  for (const [mode, feature] of [['account','broker-workspace'],['browser','guest-broker-workspace']]) {
    const scope = createPrivateScope('fixture-a',mode);
    const other = createPrivateScope('fixture-b',mode);
    const key = privateQueryKey(scope.subject,mode,feature);
    const otherKey = privateQueryKey(other.subject,mode,feature);
    scope.client.setQueryData(key,{holdings:[]});
    other.client.setQueryData(otherKey,{holdings:[]});
    await confirmPrivateWrite(scope,'holdings',{},[{symbol:'INFY'}]);
    expect(scope.client.getQueryState(key).isInvalidated).toBe(true);
    expect(other.client.getQueryState(otherKey).isInvalidated).toBe(false);
    scope.client.setQueryData(key,{holdings:[]});
    await invalidatePrivateFeatures(scope,['holdings','today']);
    expect(scope.client.getQueryState(key).isInvalidated).toBe(true);
    clearPrivateScope(scope);clearPrivateScope(other);
  }
});
