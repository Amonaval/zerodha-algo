import {useMemo} from 'react';
import {useQuery} from '@tanstack/react-query';
import {privateReadOptions} from './privateQuery';
import {brokerResearchSymbols,useBrokerStocks} from './brokerStocks';
import {readScopedResearch} from './scopedResearch';
import {effectiveInvestments,reportedBrokerValuation} from '../account/effectiveInvestments';

// All three investor routes read the same saved workspace and session-bound
// reviewed report. Derived ownership never enters workspace writes or exports.
export function useInvestmentResearch(scope){
  const {snapshot,error:brokerError,pending:brokerPending,reviewRequired,refresh:refreshBroker,refreshing:brokerRefreshing}=useBrokerStocks(scope);
  const query=useQuery({
    ...privateReadOptions(scope,'research-observations',snapshot?{brokerRead:snapshot.receivedAt}:{},
      async context=>{
        const result=await readScopedResearch(context,snapshot?brokerResearchSymbols(snapshot.rows):[]);
        if(snapshot&&(scope.brokerStocks!==snapshot||snapshot.expiresAt<=Date.now()))
          throw new DOMException('Reviewed connection changed','AbortError');
        return result;
      }),
    enabled:scope.mode!=='unknown'&&!scope.revoked&&!brokerPending,
    // The same reviewed snapshot can reuse fresh research across navigation.
    // No persistence: validation still precedes display, and revocation purges it.
    ...(snapshot?{gcTime:30_000,staleTime:30_000}:{}),
  });
  const data=!scope.revoked&&!query.isError?query.data??null:null;
  const holdings=data?.holdings, rows=snapshot?.rows, decisions=snapshot?.decisions;
  const ownership=useMemo(()=>holdings?effectiveInvestments(holdings,rows,decisions):null,[holdings,rows,decisions]);
  const brokerConfirmed=!brokerError&&!brokerPending&&!reviewRequired;
  const market=snapshot&&data?.market?.synthetic!==false?null:data?.market??null;
  const brokerValuation=reportedBrokerValuation(ownership,snapshot?.rows,brokerConfirmed);
  return {query,data,ownership,snapshot,brokerError,brokerPending,brokerConfirmed,market,reviewRequired,refreshBroker,brokerRefreshing,brokerValuation};
}
