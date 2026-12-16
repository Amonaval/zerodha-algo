import {Alert,Button,Paper,Stack,Typography} from '@mui/material';
import BrokerPreview from '../../account/BrokerPreview';
import {accountApi} from '../../account/api';
import {usePrivateQuery,usePrivateScope} from '../../services/PrivateQueryProvider';
import {ensureCurrent,confirmPrivateWrite,clearPrivateScope} from '../../services/privateQuery';
import {invalidateActiveRequests} from '../../services/activeProfile';

function AccountBroker(){
  const scope=usePrivateScope();
  const query=usePrivateQuery('broker-workspace',{},({subject,signal})=>accountApi.workspace(subject,signal));
  const api={workspaceAction:async(session,action,body)=>{
    ensureCurrent(scope);
    if(session!==scope.subject||!['broker/start','broker/holdings','broker/disconnect'].includes(action))throw new Error('Invalid broker action');
    const result=await accountApi.workspaceAction(session,action,body);
    ensureCurrent(scope);
    return result;
  }};
  function sessionLost(){
    if(scope.revoked)return;
    clearPrivateScope(scope);
    invalidateActiveRequests();
    window.location.reload();
  }
  if(query.isError)return <Paper variant="outlined" sx={{p:2,mb:2}}><Stack spacing={1}>
    <Typography component="h2" variant="h6">Zerodha connection</Typography>
    <Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>Connection status unavailable. Manual holdings and CSV remain independent.</Alert>
  </Stack></Paper>;
  if(!query.data)return <Typography sx={{mb:2}}>Checking optional Zerodha connection…</Typography>;
  return <BrokerPreview canonical api={api} session={scope.subject} onSessionLost={sessionLost}
    disabled={scope.revoked||query.isFetching} status={query.data.brokerStatus}
    workspaceHoldings={query.data.holdings} onRefresh={()=>query.refetch()}
    onStatusChange={status=>void confirmPrivateWrite(scope,'broker-workspace',{}, {...query.data,brokerStatus:status})}/>;
}
export default function ScopedBrokerConnection({verified}){
  return verified?<AccountBroker/>:<Paper variant="outlined" sx={{p:2,mb:2}}><Stack spacing={1}>
    <Typography component="h2" variant="h6">Zerodha connection</Typography>
    <Alert severity="info">Optional guest broker consent is not enabled. It requires a separate temporary server session and provider approval. Your browser holdings, watchlist and CSV import remain independent. No API key or broker credentials are required to use EquitySaar.</Alert>
  </Stack></Paper>;
}
