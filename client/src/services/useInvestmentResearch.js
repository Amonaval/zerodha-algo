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
      context=>readScopedResearch(context,snapshot?brokerResearchSymbols(snapshot.rows):[])),
    enabled:scope.mode!=='unknown'&&!scope.revoked,
    ...(snapshot?{gcTime:0}:{}),
  });
  const data=!scope.revoked&&!query.isError?query.data??null:null;
  const ownership=data?effectiveInvestments(data.holdings,snapshot?.rows,snapshot?.decisions):null;
  const brokerConfirmed=!brokerError&&!brokerPending&&!reviewRequired;
  const market=snapshot&&data?.market?.synthetic!==false?null:data?.market??null;
  const brokerValuation=reportedBrokerValuation(ownership,snapshot?.rows,brokerConfirmed);
  return {query,data,ownership,snapshot,brokerError,brokerPending,brokerConfirmed,market,reviewRequired,refreshBroker,brokerRefreshing,brokerValuation};
}
