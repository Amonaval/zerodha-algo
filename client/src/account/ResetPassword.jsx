import {Link} from 'react-router';
import { useEffect,useState } from 'react';
import { Alert,Button,Paper,Stack,TextField,Typography } from '@mui/material';
import { accountApi } from './api';
import { markAccountTransition } from '../services/identityMarker';

export default function ResetPassword(){
  const [state,setState]=useState('checking');
  const [password,setPassword]=useState('');
  const [confirmation,setConfirmation]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    let active=true;
    const invalid=window.location.hash||new URLSearchParams(window.location.search).has('status');
    window.history.replaceState(null,'',window.location.pathname);
    if(invalid){setState('invalid');return;}
    accountApi.recoveryStatus().then(result=>{if(active)setState(result.ready?'ready':'invalid');}).catch(()=>{if(active)setState('invalid');});
    return()=>{active=false;};
  },[]);
  async function update(event){
    event.preventDefault();
    if(busy||password.length<8||password!==confirmation)return;
    setBusy(true);setNotice('');
    try{
      const result=await accountApi.updatePassword(password);
      if(!result.updated)throw new Error('not updated');
      markAccountTransition();
      setState('done');
      if(!result.revoked)setNotice('Password updated; provider-wide session revocation could not be confirmed.');
    }catch{setNotice('Password update could not be completed. Check the password requirements or request a new reset link.');}
    finally{setPassword('');setConfirmation('');setBusy(false);}
  }
  return <Paper variant="outlined" sx={{p:3}}><Stack spacing={2}>
    <Typography variant="h2" component="h1">Reset password</Typography>
    {state==='checking'&&<Typography>Checking reset link…</Typography>}
    {state==='invalid'&&<Alert severity="warning">This reset link is invalid, expired or opened in a different browser. Request a new one from EquitySaar.</Alert>}
    {notice&&<Alert severity="info">{notice}</Alert>}
    {state==='ready'&&<Stack component="form" spacing={2} onSubmit={update}>
      <TextField label="New password" type="password" autoComplete="new-password" required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy} />
      <TextField label="Confirm new password" type="password" autoComplete="new-password" required value={confirmation} onChange={e=>setConfirmation(e.target.value)} disabled={busy} />
      <Button type="submit" variant="contained" disabled={busy||password.length<8||password!==confirmation}>Update password</Button>
    </Stack>}
    {state==='done'&&<Alert severity="success">Password updated. Sign in with your new password.</Alert>}
    {state!=='checking'&&<Button component={Link} to="/account" disabled={busy}>Back to sign in</Button>}
  </Stack></Paper>;
}
