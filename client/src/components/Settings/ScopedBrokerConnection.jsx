import {useNavigate} from 'react-router';
import {showBrokerStocks,missingBrokerRows,markBrokerRefresh,forgetBrokerStocks} from '../../services/brokerStocks';
import {refreshIdentity} from '../../services/lifecycle';
import {Alert,Button,Paper,Stack,Typography} from '@mui/material';
import BrokerPreview from '../../account/BrokerPreview';
import {accountApi} from '../../account/api';
import {usePrivateQuery,usePrivateScope} from '../../services/PrivateQueryProvider';
import {ensureCurrent,confirmPrivateWrite,clearPrivateScope} from '../../services/privateQuery';
import {invalidateActiveRequests} from '../../services/activeProfile';
import {readGuestBroker,guestBrokerAction} from '../../services/guestBrokerDemo';

function AccountBroker(){
  const navigate=useNavigate();
  const scope=usePrivateScope();
  const query=usePrivateQuery('broker-workspace',{},({subject,signal})=>accountApi.workspace(subject,signal));
  const api={workspaceAction:async(session,action,body)=>{
    ensureCurrent(scope);
    if(session!==scope.subject||!['broker/start','broker/holdings','broker/disconnect'].includes(action))throw new Error('Invalid broker action');
    if(action==='broker/holdings')markBrokerRefresh(scope);
    else forgetBrokerStocks(scope,true);
    const result=await accountApi.workspaceAction(session,action,body);
    ensureCurrent(scope);
    if(action==='broker/disconnect')forgetBrokerStocks(scope);
    return result;
  }};
  function sessionLost(){
    if(scope.revoked)return;
    clearPrivateScope(scope);
    invalidateActiveRequests();
    refreshIdentity();
  }
  if(query.isError)return <Paper variant="outlined" sx={{p:2,mb:2}}><Stack spacing={1}>
    <Typography component="h2" variant="h6">Zerodha connection</Typography>
    <Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>Connection status unavailable. Manual holdings and CSV remain independent.</Alert>
  </Stack></Paper>;
  if(!query.data)return <Typography sx={{mb:2}}>Checking optional Zerodha connection…</Typography>;
  return <BrokerPreview canonical missingRows={report=>missingBrokerRows(scope,report)} onShowStocks={(report,confirmMissing)=>{
    showBrokerStocks(scope,report,{confirmMissing});
    navigate('/my-stocks');
  }} api={api} session={scope.subject} onSessionLost={sessionLost}
    disabled={scope.revoked||query.isFetching} status={query.data.brokerStatus}
    workspaceHoldings={query.data.holdings} onRefresh={()=>query.refetch()}
    onStatusChange={status=>void confirmPrivateWrite(scope,'broker-workspace',{}, {...query.data,brokerStatus:status})}/>;
}
function GuestBroker(){
  const scope=usePrivateScope();
  const query=usePrivateQuery('guest-broker-workspace',{},readGuestBroker);
  const api={workspaceAction:(session,action)=>guestBrokerAction(scope,session,action)};
  if(query.isError)return <Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>Guest broker status unavailable. Your local portfolio is unchanged.</Alert>;
  if(!query.data)return <Typography>Checking optional guest connection…</Typography>;
  return <BrokerPreview guest canonical api={api} session={scope.subject}
    onSessionLost={()=>{clearPrivateScope(scope);invalidateActiveRequests();refreshIdentity();}}
    disabled={scope.revoked||query.isFetching} status={query.data.brokerStatus} workspaceHoldings={query.data.holdings}
    onRefresh={()=>query.refetch()} onStatusChange={status=>void confirmPrivateWrite(scope,'guest-broker-workspace',{}, {...query.data,brokerStatus:status})}/>;
}
export default function ScopedBrokerConnection({verified}){
  return verified?<AccountBroker/>:<GuestBroker/>;
}
