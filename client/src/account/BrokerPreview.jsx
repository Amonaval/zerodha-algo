import { useEffect, useState } from 'react';
import { Alert, Button, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';

export default function BrokerPreview({api,session,onSessionLost,disabled}) {
  const [status,setStatus]=useState(null);
  const [holdings,setHoldings]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(()=>new URLSearchParams(window.location.search).get('broker')==='failed'?'Broker callback did not complete. Check the registered redirect URL and try again.':'');
  useEffect(()=>{
    let active=true;
    api.workspaceAction(session,'broker/status').then(result=>{
      if(active)setStatus(result);
    }).catch(e=>{
      if(!active)return;
      if(['signed_out','workspace_session_changed','authentication_required'].includes(e.message))onSessionLost();
      else setError('Connection status unavailable. Manual holdings and CSV still work.');
    });
    return ()=>{active=false;};
  },[api,session,onSessionLost]);
  async function run(action,apply) {
    if(busy||disabled)return;
    setBusy(true);setError('');
    try { apply(await api.workspaceAction(session,'broker/'+action,{})); }
    catch(e) {
      setHoldings(null);
      if(['signed_out','workspace_session_changed','authentication_required'].includes(e.message))onSessionLost();
      else if(e.message==='broker_not_connected'){
        setStatus(old=>({...old,state:'disconnected'}));
        setError('Preview session expired. Reconnect to continue.');
      } else if(e.message==='broker_approval_required')setError('This account is not enabled for broker access.');
      else setError('Unable to confirm the connection action. Refresh and try again.');
    } finally {setBusy(false);}
  }
  return <Paper variant="outlined" sx={{p:{xs:2,sm:3}}}><Stack spacing={1.5}>
    <Typography variant="h2">Zerodha connection</Typography>
    <Typography color="text.secondary">Optional portfolio connection. You can continue using manual holdings and CSV without a broker.</Typography>
    {!status&&!error&&<Typography color="text.secondary">Checking connection availability…</Typography>}
    {error&&<Alert severity="warning">{error}</Alert>}
    {status&&!status.available&&<Alert severity="info">Multi-user broker connection requires provider approval. No broker credentials are needed for this workspace.</Alert>}
    {status?.available&&<>
      <Alert severity="info">{status.synthetic?'Synthetic connection demo only. No real Zerodha account, credentials or network request.':'Private personal-use connection. Holdings are read on demand; no orders or automatic portfolio changes. Disconnect before signing out to revoke the broker session.'}</Alert>
      <Typography fontWeight={600}>{status.synthetic?(status.state==='connected'?'Demo broker connected':'Demo broker disconnected'):(status.state==='connected'?'Zerodha connected':'Zerodha disconnected')}</Typography>
      {status.state!=='connected'?<Button variant="outlined" sx={{alignSelf:'flex-start'}} disabled={disabled||busy} onClick={()=>void run('start',result=>{
        const url=new URL(result.redirect,window.location.origin);
        const allowed=status.synthetic?url.origin===window.location.origin&&url.pathname==='/account/broker-preview/callback':url.origin==='https://kite.zerodha.com'&&url.pathname==='/connect/login';
        if(!allowed||url.username||url.password)throw new Error('invalid redirect');
        window.location.assign(url.href);
      })}>{status.synthetic?'Connect demo broker':'Connect Zerodha'}</Button>:<Stack direction="row" flexWrap="wrap" gap={1}>
        <Button variant="outlined" disabled={disabled||busy} onClick={()=>void run('holdings',result=>{if(result.synthetic!==status.synthetic||!Array.isArray(result.holdings))throw new Error('invalid result');setHoldings(result.holdings);})}>{status.synthetic?'Preview demo holdings':'Preview Zerodha holdings'}</Button>
        <Button disabled={disabled||busy} onClick={()=>void run('disconnect',result=>{setStatus(result);setHoldings(null);})}>{status.synthetic?'Disconnect demo broker':'Disconnect Zerodha'}</Button>
      </Stack>}
      {holdings&&<><Typography variant="body2">{status.synthetic?'Sample broker holdings only — nothing added to your portfolio.':'Broker-reported holdings — nothing added to your portfolio. Quantity and T1 shown separately.'}</Typography>
        <TableContainer><Table size="small" aria-label={status.synthetic?"Demo broker holdings":"Zerodha holdings"}><TableHead><TableRow><TableCell>Symbol</TableCell>{!status.synthetic&&<TableCell>Exchange</TableCell>}<TableCell>Quantity</TableCell>{!status.synthetic&&<TableCell>T1 quantity</TableCell>}<TableCell>Avg. cost (₹)</TableCell></TableRow></TableHead><TableBody>{holdings.map(row=><TableRow key={(row.exchange||'')+':'+row.symbol}><TableCell>{row.symbol}</TableCell>{!status.synthetic&&<TableCell>{row.exchange??'—'}</TableCell>}<TableCell>{row.quantity??'—'}</TableCell>{!status.synthetic&&<TableCell>{row.t1Quantity??'—'}</TableCell>}<TableCell>{(status.synthetic?row.avgPrice:row.averagePrice)??'—'}</TableCell></TableRow>)}</TableBody></Table></TableContainer></>}
    </>}
  </Stack></Paper>;
}
