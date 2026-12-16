import {useState} from 'react';
import {Alert,Box,Button,Paper,Stack,Typography} from '@mui/material';
import {readPersonal} from '../../services/scopedPersonal';
import {readWorkspace} from '../../services/scopedResearch';
import {downloadBackup} from '../../services/browserWorkspace';
import {accountApi} from '../../account/api';
import {listBrowserProfiles,readBrowserProfile,portableWorkspace,parsePortable} from '../../services/browserWorkspace';
import {usePrivateScope} from '../../services/PrivateQueryProvider';
import {ensureCurrent,invalidatePrivateFeatures} from '../../services/privateQuery';

export default function GuestImport(){
  const scope=usePrivateScope();
  const [profiles,setProfiles]=useState(null);
  const [pending,setPending]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  async function run(action){
    if(busy)return;
    setBusy(true);setError('');setMessage('');
    try{ensureCurrent(scope);await action();ensureCurrent(scope);}
    catch{if(!scope.revoked)setError('Transfer could not be confirmed. Refresh the preview before retrying. Your browser backup is unchanged.');}
    finally{setBusy(false);}
  }
  async function preview(backup){
    setPending(null);
    ensureCurrent(scope);
    const result=await accountApi.workspaceAction(scope.subject,'guest-import/preview',{backup});
    ensureCurrent(scope);
    setPending({backup,result});
  }
  async function confirm(){
    const {backup,result}=pending;
    const done=await accountApi.workspaceAction(scope.subject,'guest-import/confirm',{backup,digest:result.digest});
    ensureCurrent(scope);
    if(!['imported','already_imported'].includes(done.state))throw new Error('Unconfirmed transfer');
    setPending(null);
    setMessage(done.state==='imported'?'Workspace copied to your account. Your browser source is unchanged.':'This backup was already imported. No duplicate records were created.');
    await invalidatePrivateFeatures(scope,['today','watchlist','holdings','portfolio','preferences','paper','virtual','rules','research-observations']);
  }
  return <Paper variant="outlined" sx={{p:2,mb:2}}><Stack spacing={1.5}>
    <Typography component="h2" variant="h6">Copy a guest workspace to this account</Typography>
    <Typography variant="body2" color="text.secondary">Choose one browser profile or portable backup. Initial transfer is allowed only into an empty account. No account or browser records are overwritten. The browser profile name remains a local label; saved preferences are copied if present.</Typography>
    <Box sx={{display:'flex',gap:1,flexWrap:'wrap'}}>
      <Button disabled={busy} onClick={()=>run(async()=>{setPending(null);const rows=await listBrowserProfiles();ensureCurrent(scope);setProfiles(rows);})}>Find browser profiles</Button>
      <Button component="label" disabled={busy}>Choose backup file<input hidden type="file" accept=".json,application/json" onChange={e=>{
        const file=e.target.files?.[0];e.target.value='';setPending(null);
        if(file)run(async()=>{if(file.size>128*1024)throw new Error('Backup too large');await preview(parsePortable(await file.text()));});
      }}/></Button>
    </Box>
    {profiles?.length===0&&<Typography variant="body2">No browser profiles found in this browser.</Typography>}
    {profiles?.map(row=><Button variant="outlined" key={row.id} disabled={busy} onClick={()=>run(async()=>preview(portableWorkspace(await readBrowserProfile(row.id))))}>{row.name}</Button>)}
    {pending&&<Alert severity={pending.result.state==='conflict'?'warning':'info'}>
      <Typography variant="body2">{pending.result.name}: {pending.result.summary.holdings} holdings, {pending.result.summary.watchlist} tracked stocks, {pending.result.summary.preferences} preference record, {pending.result.summary.paper} paper trades, {pending.result.summary.virtual} virtual portfolios, {pending.result.summary.rules||0} saved rules. Recorded acquisition cost ₹{pending.result.summary.acquisitionCost}.</Typography>
      {pending.result.state==='conflict'?<Typography variant="body2">Account already contains records or a different transfer. Nothing was copied.</Typography>:pending.result.state==='already_imported'?<Typography variant="body2">This backup was previously transferred. Nothing will be duplicated.</Typography>:<Button disabled={busy} onClick={()=>run(confirm)}>Confirm copy to my account</Button>}
      <Button disabled={busy} onClick={()=>setPending(null)}>Cancel</Button>
    </Alert>}
    {error&&<Alert severity="error">{error}</Alert>}
    {message&&<Alert severity="success">{message}</Alert>}
  </Stack></Paper>;
}

export function WorkspaceBackup(){
  const scope=usePrivateScope();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  async function download(){
    setBusy(true);setError(false);
    try{
      ensureCurrent(scope);
      const [workspace,preferences,paper,virtual,rules]=await Promise.all([
        readWorkspace(scope), ...['preferences','paper','virtual','rules'].map(feature=>readPersonal(feature,scope))
      ]);
      ensureCurrent(scope);
      downloadBackup({...workspace,name:'Workspace backup',preferences:preferences.profile,
        paper:paper.rows,virtual:virtual.rows,rules:rules.rows});
    }catch{setError(true);}
    finally{setBusy(false);}
  }
  return <Paper variant="outlined" sx={{p:2,mb:2}}>
    <Typography component="h2" variant="h6">Portable backup</Typography>
    <Typography variant="body2">Download holdings, watchlist, preferences, paper trades, virtual portfolios and rules. Restore into a new browser profile or preview a copy into an empty account. Keep the file private. Broker access, journal notes and server configuration stay on the server.</Typography>
    <Button disabled={busy} onClick={download}>Export workspace JSON</Button>
    {error&&<Alert severity="warning">Could not validate the complete backup. No file was exported.</Alert>}
  </Paper>;
}
