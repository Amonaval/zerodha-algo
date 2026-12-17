import { useState } from 'react';
import { Alert,Box,Button,Paper,Stack,TextField,Typography } from '@mui/material';
import { usePrivateQuery,usePrivateScope } from '../../services/PrivateQueryProvider';
import { confirmPrivateWrite,invalidatePrivateFeatures } from '../../services/privateQuery';
import { readPersonal,writePersonal } from '../../services/scopedPersonal';

function Editor({profile,scope}){
  const [value,setValue]=useState(()=>profile?{displayName:profile.displayName,riskLevel:profile.riskLevel,capital:profile.capital}:{displayName:'',riskLevel:'MODERATE',capital:''});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const set=key=>event=>setValue(old=>({...old,[key]:event.target.value}));
  async function save(event){
    event.preventDefault();if(busy)return;setBusy(true);setError('');
    try{const next=await writePersonal(scope,'preferences','save',{profile:{...value,displayName:value.displayName.trim()},revision:profile?.revision??null});await confirmPrivateWrite(scope,'preferences',{},next);}
    catch{setError('Preferences could not be confirmed. Refresh before editing again.');await invalidatePrivateFeatures(scope,['preferences']);}
    finally{setBusy(false);}
  }
  return <Box component="form" onSubmit={save}><Stack spacing={1.5}>
    {error&&<Alert severity="error">{error}</Alert>}
    <TextField label="Display name" required value={value.displayName} onChange={set('displayName')} slotProps={{htmlInput:{maxLength:60}}}/>
    <Box component="details" open={!profile}><Typography component="summary" variant="body2" sx={{cursor:'pointer'}}>Paper-trading planning details</Typography>
      <TextField sx={{mt:1}} label="Planned paper capital (₹)" required value={value.capital} onChange={set('capital')} slotProps={{htmlInput:{inputMode:'decimal'}}}/>
      <Typography variant="caption" color="text.secondary" display="block">A personal planning amount only. It does not change your portfolio, broker balance, alerts or strategy execution.</Typography>
    </Box>
    <Button type="submit" variant="contained" disabled={busy||!value.displayName.trim()||!value.capital}>Save profile preferences</Button>
    {profile&&<Typography variant="caption">Saved profile: {profile.displayName}</Typography>}
  </Stack></Box>;
}
export default function ScopedPreferences(){
  const scope=usePrivateScope();
  const query=usePrivateQuery('preferences',{},context=>readPersonal('preferences',context));
  return <Paper variant="outlined" sx={{p:2,mb:2}}><Typography variant="h6" gutterBottom>Personal profile</Typography>
    <Typography variant="body2" color="text.secondary" sx={{mb:2}}>Optional profile details. Not required to connect Zerodha or view your investments.</Typography>
    {query.isError?<Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>Could not load your profile details. Your investments remain separate.</Alert>:query.data?<Editor key={query.data.profile?.revision||'new'} profile={query.data.profile} scope={scope}/>:<Typography>Loading profile preferences…</Typography>}
  </Paper>;
}
