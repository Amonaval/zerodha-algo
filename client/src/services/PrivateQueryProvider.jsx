import { createContext, useContext, useEffect, useState } from 'react';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { subscribeSessionInvalidation } from './activeProfile';
import { clearPrivateScope, createPrivateScope, privateReadOptions } from './privateQuery';

const ScopeContext = createContext(null);

// The parent keys this provider by subject and confirmed mode. No persisted cache.
export function PrivateQueryProvider({ subject, mode, operator=false, children }) {
  const [scope] = useState(() => ({...createPrivateScope(subject, mode),operator}));
  useEffect(() => {
    const unsubscribe = subscribeSessionInvalidation(() => clearPrivateScope(scope));
    return () => {
      unsubscribe();
      clearPrivateScope(scope, false);
    };
  }, [scope]);
  return <ScopeContext.Provider value={scope}><QueryClientProvider client={scope.client}>{children}</QueryClientProvider></ScopeContext.Provider>;
}

export function usePrivateScope() {
  const scope = useContext(ScopeContext);
  if (!scope) throw new Error('Private query provider missing');
  return scope;
}

export function usePrivateQuery(feature, params, read, enabled = true) {
  const scope = usePrivateScope();
  return useQuery({ ...privateReadOptions(scope, feature, params, read), enabled: enabled && scope.mode !== 'unknown' });
}
