import { QueryClient } from '@tanstack/react-query';

export function retryPrivateRead(failureCount, error) {
  if (failureCount >= 1 || error?.name === 'AbortError' || error?.code === 'ERR_CANCELED') return false;
  const status = error?.response?.status;
  return status == null ? !!error?.isAxiosError : status >= 500 && status <= 599;
}

export function privateQueryKey(subject, mode, feature, params = {}) {
  return ['private', subject, mode, feature, params];
}

export function createPrivateScope(subject, mode) {
  if (!subject || !['demo', 'live', 'account', 'browser', 'unknown'].includes(mode)) throw new Error('Invalid private query scope');
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000, gcTime: 5 * 60_000,
        retry: retryPrivateRead, retryDelay: 1000,
        refetchOnWindowFocus: false, refetchOnReconnect: false,
      },
      mutations: { retry: false },
    },
  });
  return { client, subject, mode, revoked: false };
}

export function clearPrivateScope(scope, revoke = true) {
  if (revoke) scope.revoked = true;
  delete scope.brokerStocks;
  delete scope.brokerIssue;
  void scope.client.cancelQueries();
  scope.client.clear();
}

export function ensureCurrent(scope, signal) {
  if (scope.revoked || scope.mode === 'unknown' || signal?.aborted) throw new DOMException('Private scope changed', 'AbortError');
}

export function privateReadOptions(scope, feature, params, read) {
  return {
    queryKey: privateQueryKey(scope.subject, scope.mode, feature, params),
    queryFn: async ({ signal }) => {
      ensureCurrent(scope, signal);
      const data = await read({ signal, subject: scope.subject, mode: scope.mode });
      ensureCurrent(scope, signal);
      return data;
    },
  };
}

export async function invalidatePrivateFeatures(scope, features) {
  if (scope.revoked) return;
  // Reconciliation embeds holdings in a separate private query. Invalidate it
  // on every confirmed holdings write/transfer, in both storage modes.
  const affected = new Set(features);
  if([...affected].some(feature=>['holdings','watchlist','portfolio','today'].includes(feature)))affected.add('research-observations');
  if (affected.has('holdings')) affected.add(scope.mode === 'browser' ? 'guest-broker-workspace' : 'broker-workspace');
  await Promise.all([...affected].map(feature => scope.client.invalidateQueries({
    queryKey: ['private', scope.subject, scope.mode, feature],
  })));
}

// Server response is authoritative; never optimistically create financial data.
// Cancel a pre-write read before publishing its confirmed replacement.
export async function confirmPrivateWrite(scope, feature, params, data, related = []) {
  if (scope.revoked) return false;
  const queryKey = privateQueryKey(scope.subject, scope.mode, feature, params);
  await scope.client.cancelQueries({ queryKey, exact: true });
  if (scope.revoked) return false;
  scope.client.setQueryData(queryKey, data);
  const affected = feature === 'holdings' ? [...related, scope.mode === 'browser' ? 'guest-broker-workspace' : 'broker-workspace'] : related;
  await invalidatePrivateFeatures(scope, affected);
  return !scope.revoked;
}
