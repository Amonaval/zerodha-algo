import { useEffect,useRef,useState } from 'react';
import {useBrokerReport} from '../services/brokerStocks';
import ReconciliationPreview from './ReconciliationPreview';
import { Alert, Button, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';

export default function BrokerPreview({api,onShowStocks,missingRows,session,onSessionLost,disabled,status,onRefresh,onStatusChange,workspaceHoldings=[],canonical=false,guest=false}) {
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const [report,setReport]=useBrokerReport(status);
  const holdings=report?.holdings;
  const missing=report&&missingRows?missingRows(report):[];
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(()=>{
    const reason=new URLSearchParams(window.location.search).get('broker');
    const messages={
      failed:'Broker callback did not complete. Start a fresh connection.',
      intent_expired:'Connection attempt expired or already used. Click Connect Zerodha again in this browser.',
      state_mismatch:'Broker callback state does not match this connection attempt. Start a fresh connection in the same browser.',
      parameters_invalid:'Zerodha callback parameters were not accepted. Start a fresh connection.',
      owner_mismatch:'The authorized Zerodha client ID does not match the configured personal account.',
      exchange_rejected:'Zerodha rejected the token exchange. Check the application key and secret locally, then reconnect.',
      exchange_unavailable:'Zerodha token exchange could not be confirmed. Retry a fresh connection.',
      account_not_enabled:'This signed-in account is not enabled for personal Zerodha access.',
    };
    return Object.hasOwn(messages,reason)?messages[reason]:'';
  });
  async function run(action,apply) {
    if(busy||disabled)return;
    setBusy(true);setError('');setReport(null);
    try { const result=await api.workspaceAction(session,'broker/'+action,{});if(mounted.current)apply(result); }
    catch(e) {
      if(!mounted.current)return;
      setReport(null);
      if(['signed_out','workspace_session_changed','authentication_required'].includes(e.message))onSessionLost();
      else if(e.message==='broker_not_connected'){
        onStatusChange({...status,state:'disconnected'});
        setError('Preview session expired. Reconnect to continue.');
      } else if(e.message==='broker_approval_required')setError('The broker connection is not available for this account. You can continue without it.');
      else if(e.message==='broker_callback_host')setError(canonical?'For the registered local broker callback, open http://127.0.0.1:3000/settings in the same signed-in browser.':'For the registered local broker callback, use http://127.0.0.1:3000/account and sign in there.');
      else setError('Unable to confirm the connection action. Refresh and try again.');
    } finally {if(mounted.current)setBusy(false);}
  }
  return <Paper variant="outlined" sx={{p:{xs:2,sm:3}}}><Stack spacing={1.5}>
    <Typography variant="h2">Zerodha connection</Typography>
    <Typography color="text.secondary">Optional portfolio connection. You can continue using manual holdings and CSV without a broker.</Typography>
    {!status&&<Alert severity="warning">Broker status missing from workspace response. Restart the latest account backend and rebuild the client.</Alert>}
    {error&&<Alert severity="warning">{error}</Alert>}
    {status&&!status.available&&<Alert severity={status.state==='unavailable'?'warning':'info'}>{
      status.reason==='guest_disabled'?'Guest broker consent is not enabled for this application. Manual holdings and CSV remain independent; no broker credentials are required.':
      status.reason==='personal_disabled'?'Zerodha is optional and is not enabled for this application. You can add holdings manually or import CSV; no personal API keys are required.':
      status.reason==='owner_not_enabled'?'This optional personal broker test is not enabled for this account. All other account features remain available.':
      status.reason==='other_login_active'?'A different login session already holds the personal connection. Disconnect it or restart the local preview.':
      status.reason==='status_unavailable'?'Broker status could not be determined. Retry; manual holdings and CSV remain available.':
      'Multi-user broker connection requires provider approval. No broker credentials are needed for this workspace.'
    }</Alert>}
    {(!status||status.state==='unavailable'||error)&&<Button variant="outlined" sx={{alignSelf:'flex-start'}} disabled={disabled||busy} onClick={()=>{setError('');setReport(null);void onRefresh();}}>Check connection again</Button>}
    {status?.available&&<>
      <Alert severity="info">{status.synthetic?'Synthetic connection demo only. No real Zerodha account, credentials or network request.':status.mode==='consent'?'Authorize your own Zerodha account on the official Kite sign-in page. No API key or secret is requested from you. Read-only local preview; disconnect to revoke the session.':'Private personal-use connection. Holdings are read on demand; no orders or automatic portfolio changes. Disconnect before signing out to revoke the broker session.'}</Alert>
      <Typography fontWeight={600}>{status.synthetic?(status.state==='connected'?'Demo broker connected':'Demo broker disconnected'):(status.state==='connected'?'Zerodha connected':'Zerodha disconnected')}</Typography>
      {status.state!=='connected'?<Button variant="outlined" sx={{alignSelf:'flex-start'}} disabled={disabled||busy} onClick={()=>void run('start',result=>{
        const url=new URL(result.redirect,window.location.origin);
        const allowed=status.synthetic?url.origin===window.location.origin&&url.pathname===(guest?'/account/guest-broker/callback':'/account/broker-preview/callback'):url.origin==='https://kite.zerodha.com'&&url.pathname==='/connect/login';
        if(!allowed||url.username||url.password)throw new Error('invalid redirect');
        window.location.assign(url.href);
      })}>{status.synthetic?'Connect demo broker':'Connect Zerodha'}</Button>:<Stack direction="row" sx={{flexWrap:'wrap',gap:1}}>
        <Button variant="outlined" disabled={disabled||busy} onClick={()=>void run('holdings',result=>{if(result.synthetic!==status.synthetic||!Array.isArray(result.holdings)||
          (!status.synthetic&&(result.connectedAt!==status.connectedAt||result.expiresAt!==status.expiresAt||!(result.expiresAt>Date.now()))))throw new Error('invalid result');setReport({...result,receivedAt:Date.now()});})}>{status.synthetic?'Preview demo holdings':'Preview Zerodha holdings'}</Button>
        <Button disabled={disabled||busy} onClick={()=>void run('disconnect',result=>{onStatusChange(result);setReport(null);})}>{status.synthetic?'Disconnect demo broker':'Disconnect Zerodha'}</Button>
      </Stack>}
      {status.state==='connected'&&holdings&&<><Typography variant="body2">{status.synthetic?'Sample broker holdings only — nothing added to your portfolio.':'Broker-reported holdings ready for review. Quantity and T1 are separate; saved investments will not be changed.'}</Typography>
        <TableContainer><Table size="small" aria-label={status.synthetic?"Demo broker holdings":"Zerodha holdings"}><TableHead><TableRow><TableCell>Symbol</TableCell>{!status.synthetic&&<TableCell>Exchange</TableCell>}<TableCell>Quantity</TableCell>{!status.synthetic&&<TableCell>T1 quantity</TableCell>}<TableCell>Avg. cost (₹)</TableCell></TableRow></TableHead><TableBody>{holdings.map((row,index)=><TableRow key={(row.exchange||'')+':'+row.symbol+':'+index}><TableCell>{row.symbol}</TableCell>{!status.synthetic&&<TableCell>{row.exchange??'—'}</TableCell>}<TableCell>{row.quantity??'—'}</TableCell>{!status.synthetic&&<TableCell>{row.t1Quantity??'—'}</TableCell>}<TableCell>{(status.synthetic?row.avgPrice:row.averagePrice)??'—'}</TableCell></TableRow>)}</TableBody></Table></TableContainer><ReconciliationPreview holdings={holdings} workspaceHoldings={workspaceHoldings} synthetic={status.synthetic}/>
        {!status.synthetic&&!holdings.length&&<Alert severity="warning">Empty broker report. It does not replace previously reviewed ownership. Read again to confirm coverage.</Alert>}
        {onShowStocks&&!status.synthetic&&holdings.length>0&&<><Typography variant="caption">Review the reported holdings to include eligible shares in your investment views for this tab. Market research sends only authorized NSE symbols.</Typography>
          {missing.length>0&&<Alert severity="warning">{missing.length} previously reviewed rows are missing or have changed identity. Confirm only if this is the complete broker report; otherwise read again.</Alert>}
          <Button disabled={busy||disabled} onClick={()=>{
          try{onShowStocks(report,missing.length>0);}catch{setError('Refresh your broker holdings before opening My Stocks.');}
        }}>{missing.length?'Confirm changed report and show in My Stocks':'Show in My Stocks'}</Button></>}</>}
    </>}
  </Stack></Paper>;
}
