import { useState } from 'react';
import { Alert, Button, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';

export default function AdminPreview({api,session,onSessionLost,disabled}) {
  const [data,setData]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function load(){
    if(busy||disabled)return;
    setBusy(true);setData(null);setError('');
    try {
      const result=await api.admin(session);
      if(result.synthetic!==true||!Array.isArray(result.users)||!result.counts||!result.policy)throw new Error('invalid result');
      setData(result);
    } catch(e){
      if(['signed_out','workspace_session_changed','authentication_required'].includes(e.message))onSessionLost();
      else setError(e.message==='admin_forbidden'?'Administrator access is no longer available.':'Administration preview could not be loaded.');
    } finally {setBusy(false);}
  }
  return <Paper variant="outlined" sx={{p:{xs:2,sm:3}}}><Stack spacing={2}>
    <Typography variant="h2">Administration preview</Typography>
    <Alert severity="info">Synthetic pilot administration. Read-only demo; no live users, settings, holdings or provider credentials. Registration and integration changes are not enabled.</Alert>
    <Stack direction="row" sx={{gap:1,flexWrap:'wrap'}}><Button variant="outlined" disabled={disabled||busy} onClick={()=>void load()}>{data?'Refresh administration':'Open administration'}</Button>{data&&<Button onClick={()=>setData(null)}>Close administration</Button>}</Stack>
    {error&&<Alert severity="warning">{error}</Alert>}
    {data&&<>
      <Typography variant="body2">{data.counts.members} fixture accounts · {data.counts.admins} administrator</Typography>
      <Typography fontWeight={600}>User roster</Typography>
      <TableContainer><Table size="small" aria-label="Admin user roster"><TableHead><TableRow><TableCell>Account</TableCell><TableCell>Role</TableCell></TableRow></TableHead><TableBody>{data.users.map(row=><TableRow key={row.label}><TableCell>{row.label}</TableCell><TableCell>{row.role==='admin'?'Administrator':'Member'}</TableCell></TableRow>)}</TableBody></Table></TableContainer>
      <Typography fontWeight={600}>Access and integrations</Typography>
      <Typography variant="body2">Registration: {data.policy.registration==='closed'?'Closed':'Unavailable'}</Typography>
      <Typography variant="body2">Multi-user Zerodha: {data.policy.broker==='approval_required'?'Provider approval required':'Unavailable'}</Typography>
      <Typography variant="body2">Invitation management: Unavailable</Typography>
      <Typography variant="body2">Usage and errors: No verified aggregate data available</Typography>
    </>}
  </Stack></Paper>;
}
