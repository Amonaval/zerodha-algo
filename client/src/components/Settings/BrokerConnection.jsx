import {useBrokerReport,showBrokerStocks,missingBrokerRows,markBrokerRefresh,forgetBrokerStocks} from '../../services/brokerStocks';
import ReconciliationPreview from '../../account/ReconciliationPreview';
import {usePrivateQuery} from '../../services/PrivateQueryProvider';
import {readScopedHoldings} from '../../services/scopedHoldings';
import {refreshIdentity} from '../../services/lifecycle';
import {useCallback,useEffect,useState} from 'react';
import {Alert,Box,Button,Chip,Paper,Stack,Table,TableBody,TableCell,TableContainer,TableHead,TableRow,Typography} from '@mui/material';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router';
import { clearActiveProfile } from '../../services/activeProfile';
const apiService={get:(p,_params,config)=>axios.get('/api'+p,config),post:p=>axios.post('/api'+p,{},{timeout:15000})};
export default function BrokerConnection({compact=false,scope}) {
  const [info,setInfo]=useState(null),[busy,setBusy]=useState(false),[report,setReport]=useBrokerReport(info),[error,setError]=useState('');
  const rows=report?.holdings;
  const load=useCallback(async()=>{
    try {
      const r=await apiService.get('/broker/status',{}, {timeout:8000});
      if (r.data?.success!==true || typeof r.data.enabled!=='boolean') throw new Error('Unexpected response');
      setInfo(r.data);
    } catch(e) {
      const status=e.response?.status;
      setInfo({state:'unavailable',enabled:false,reason:status===401?'sign_in_required':status===404?'endpoint_missing':'api_unreachable'});
    }
  },[]);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (!params.has('broker')) return;
    if (params.get('broker') !== 'connected') {
      setError('Broker connection did not complete. Please try again.');
    }
    // Consume the callback once without discarding other filters or the
    // router's history index. Back must return to the preceding screen.
    params.delete('broker');
    navigate(
      { pathname: location.pathname, search: params.toString(), hash: location.hash },
      { replace: true, state: location.state }
    );
  }, [location, navigate]);

  async function action(kind) {
    setBusy(true);setError('');setReport(null);
    if(scope){if(kind==='holdings')markBrokerRefresh(scope);else forgetBrokerStocks(scope,true);}
    try {
      if(kind==='connect'){const r=await apiService.post('/broker/connect'); const url=new URL(r.data.loginUrl); if(url.origin!=='https://kite.zerodha.com')throw new Error('Invalid broker URL');window.location.assign(url.href);return;}
      if(kind==='disconnect'){await apiService.post('/broker/disconnect');if(scope)forgetBrokerStocks(scope);await load();}
      if(kind==='holdings'){const r=await apiService.get('/broker/holdings',{}, {timeout:15000});if(!r.data.success||!Array.isArray(r.data.data)||r.data.connectedAt!==info.connectedAt||r.data.expiresAt!==info.expiresAt||!(r.data.expiresAt>Date.now()))throw Error('Invalid report');
        setReport({holdings:r.data.data,synthetic:false,connectedAt:r.data.connectedAt,expiresAt:r.data.expiresAt,receivedAt:Date.now()});}
    } catch(e){setError(e.response?.data?.error||'Broker service unavailable. Try again.');} finally{setBusy(false);}
  }
  const saved=info?.state==='saved';
  const missing=scope&&report?missingBrokerRows(scope,report):[];
  return <Paper variant="outlined" sx={{p:2,mb:2}}>
    <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }} spacing={1}><Box><Typography variant="h6">Zerodha Kite</Typography><Typography variant="caption" sx={{ color: "text.secondary" }}>Optional read-only portfolio connection</Typography></Box><Chip size="small" variant="outlined" label={!info?'Checking…':saved?'Session saved':info.enabled?'Not connected':'Unavailable'}/></Stack>
    {saved && <Typography variant="caption" sx={{ display: "block",mt:1}}>Expected expiry: {new Date(info.expiresAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST. The broker may revoke it earlier.</Typography>}
    {!info?.enabled && info && <Box sx={{mt:1.5}}>
      <Alert severity="info" variant="outlined">
        {({
          configuration_required:'Broker setup is incomplete on the server.',
          sign_in_required:'A verified app profile is required. The automatic development profile is not a sign-in.',
          profile_not_authorized:'Your signed-in profile is not authorised for broker connections. Use the configured owner profile.',
          endpoint_missing:'Broker API not found. Check that the backend is running the latest branch.',
          api_unreachable:'Could not reach the broker API. Check the backend and development proxy.'
        })[info.reason] || 'Broker connection is unavailable.'}
        {!!info.issues?.length && <Box component="ul" sx={{pl:2,mb:0}}>{info.issues.map(issue=><li key={issue}>{issue}</li>)}</Box>}
      </Alert>
      <Stack direction="row" spacing={1} sx={{mt:1,flexWrap:'wrap'}}>
        <Button size="small" onClick={load}>Check again</Button>
        {info.reason==='sign_in_required' && !localStorage.getItem('profileToken') && <Button size="small" variant="contained" onClick={()=>{clearActiveProfile();refreshIdentity('/');}}>Sign in</Button>}
      </Stack>
      {!import.meta.env.PROD && <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>From the repository root run npm run broker:check. Restart the backend after changing .env. Never share credentials or tokens.</Typography>}
    </Box>}
    {info?.enabled && <Stack direction="row" spacing={1} sx={{mt:1.5,flexWrap:'wrap'}}><Button variant="contained" size="small" disabled={busy} onClick={()=>action('connect')}>{saved?'Reconnect':'Connect Zerodha'}</Button>{saved&&<><Button size="small" disabled={busy} onClick={()=>action('holdings')}>Read holdings</Button><Button size="small" disabled={busy} onClick={()=>action('disconnect')}>Disconnect</Button></>}</Stack>}
    {error&&<Alert severity="warning" sx={{mt:1}}>{error}</Alert>}
    {rows&&<TableContainer sx={{mt:2,maxHeight:compact?240:420}}><Table size="small" stickyHeader><TableHead><TableRow><TableCell>Stock</TableCell><TableCell align="right">Quantity</TableCell><TableCell align="right">Average price</TableCell><TableCell align="right">Last price</TableCell></TableRow></TableHead><TableBody>{rows.map((r,i)=><TableRow key={r.exchange+':'+r.symbol+':'+i}><TableCell>{r.exchange??'—'}:{r.symbol}</TableCell><TableCell align="right">{r.quantity??'—'}</TableCell><TableCell align="right">{r.averagePrice??'—'}</TableCell><TableCell align="right">{r.lastPrice??'—'}</TableCell></TableRow>)}</TableBody></Table>{!rows.length&&<Typography variant="body2">No holdings returned.</Typography>}</TableContainer>}
    {rows&&<CompareHoldings rows={rows}/> }
    {scope&&rows?.length>0&&<><Typography variant="caption">Review the reported holdings to include eligible shares in your investment views for this tab. Market research sends only authorized NSE symbols.</Typography>
      {missing.length>0&&<Alert severity="warning">{missing.length} previously reviewed rows are missing or have changed identity. Confirm only if this is the complete broker report; otherwise read again.</Alert>}
      <Button disabled={busy} onClick={()=>{
      try{showBrokerStocks(scope,report,{confirmMissing:missing.length>0});navigate('/my-stocks');}
      catch{setError('Refresh your broker holdings before opening My Stocks.');}
    }}>{missing.length?'Confirm changed report and show in My Stocks':'Show in My Stocks'}</Button></>}
  </Paper>;
}

function CompareHoldings({rows}){
  const query=usePrivateQuery('holdings',{},({subject,signal,mode})=>readScopedHoldings(subject,signal,mode));
  if(query.isError)return <Alert severity="warning">Manual holdings unavailable for comparison.</Alert>;
  return query.data?<ReconciliationPreview holdings={rows} workspaceHoldings={query.data} synthetic={false}/>:null;
}
