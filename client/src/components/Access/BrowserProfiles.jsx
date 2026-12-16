import { useEffect,useState } from 'react';
import { Alert,Box,Button,Paper,Stack,TextField,Typography } from '@mui/material';
import { createBrowserProfile,importBrowserProfile,listBrowserProfiles,readBrowserProfile,portableWorkspace,parsePortable,selectBrowserProfile,selectedBrowserProfile,leaveBrowserProfile } from '../../services/browserWorkspace';

export default function BrowserProfiles({active=false}){
  const [profiles,setProfiles]=useState([]);
  const [name,setName]=useState('');
  const [preview,setPreview]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{let mounted=true;listBrowserProfiles().then(rows=>{if(mounted)setProfiles(rows);}).catch(()=>{if(mounted)setError('Browser profiles unavailable. Existing data has not been changed.');});return()=>{mounted=false;};},[]);
  function enter(id){selectBrowserProfile(id);window.location.assign('/');}
  async function run(action){if(busy)return;setBusy(true);setError('');try{await action();}catch(e){setError(e.message||'Could not complete browser profile action');}finally{setBusy(false);}}
  async function download(){
    const profile=portableWorkspace(await readBrowserProfile(selectedBrowserProfile()));
    const url=URL.createObjectURL(new Blob([JSON.stringify(profile)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='equitysaar-browser-backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <Paper variant="outlined" sx={{p:2,my:2}}><Stack spacing={1.5}>
    <Typography variant="h6" component="h2">Browser profiles</Typography>
    <Typography variant="body2" color="text.secondary">Keep your watchlist and holdings in this browser without registration. Export a backup before clearing browser data. Existing server profiles stay separate.</Typography>
    {error&&<Alert severity="error">{error}</Alert>}
    {profiles.map(profile=><Button key={profile.id} variant="outlined" disabled={busy||(active&&profile.id===selectedBrowserProfile())} onClick={()=>run(()=>enter(profile.id))}>{profile.name}{active&&profile.id===selectedBrowserProfile()?' (active)':''}</Button>)}
    <Box component="form" onSubmit={e=>{e.preventDefault();run(async()=>enter((await createBrowserProfile(name)).id));}} sx={{display:'flex',gap:1,flexWrap:'wrap'}}>
      <TextField size="small" label="New browser profile name" value={name} onChange={e=>setName(e.target.value)} slotProps={{htmlInput:{maxLength:60}}}/>
      <Button type="submit" disabled={busy||!name.trim()} variant="contained">Create browser profile</Button>
    </Box>
    <Button component="label" disabled={busy}>Import browser backup<input hidden type="file" accept=".json,application/json" onChange={e=>{
      const file=e.target.files?.[0];e.target.value='';setPreview(null);if(file)run(async()=>{if(file.size>128*1024)throw new Error('Backup too large');setPreview(parsePortable(await file.text()));});
    }}/></Button>
    {preview&&<Alert severity="info">Import as a new profile: {preview.name} · {preview.watchlist.length} tracked stocks · {preview.holdings.length} holdings · {preview.paper?.length||0} paper trades · {preview.virtual?.length||0} virtual portfolios · {preview.rules?.length||0} saved rules. No existing profile will be overwritten.
      <Button disabled={busy} onClick={()=>run(async()=>enter((await importBrowserProfile(preview)).id))}>Confirm import</Button><Button onClick={()=>setPreview(null)}>Cancel</Button>
    </Alert>}
    {active&&<><Button disabled={busy} onClick={()=>run(download)}>Export browser backup</Button><Button disabled={busy} onClick={()=>{leaveBrowserProfile();window.location.assign('/');}}>Return to existing local access</Button></>}
    <Typography variant="caption" color="text.secondary">Backups include watchlist, holdings, preferences, paper trades and virtual portfolios. Version 4 also preserves saved alert definitions and strategy drafts; versions 1–3 remain importable.</Typography>
  </Stack></Paper>;
}
