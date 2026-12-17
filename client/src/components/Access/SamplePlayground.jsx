import {useEffect,useState} from 'react';
import {Alert,Button,Paper,Stack,Typography} from '@mui/material';
import {SAMPLE_PROFILES,isSampleProfile} from '../../services/sampleProfiles';
import {openSampleProfile,selectBrowserProfile,selectedBrowserProfile,leaveBrowserProfile} from '../../services/browserWorkspace';
import {refreshIdentity} from '../../services/lifecycle';
export default function SamplePlayground({verified=false}){
 const [enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reset,setReset]=useState(null);
 const active=selectedBrowserProfile();
 useEffect(()=>{const controller=new AbortController();fetch('/api/account/launch-capabilities',{credentials:'omit',signal:controller.signal}).then(r=>r.ok?r.json():null).then(data=>setEnabled(data?.samplePlayground===true)).catch(()=>{});return()=>controller.abort();},[]);
 async function enter(id,restore=false){
  if(busy||verified)return;setBusy(true);setError('');
  try{await openSampleProfile(id,{reset:restore});selectBrowserProfile(id);refreshIdentity('/');}
  catch{setError('Sample workspace could not be opened. Existing profiles are unchanged.');}
  finally{setBusy(false);setReset(null);}
 }
 if(!enabled&&!isSampleProfile(active))return null;
 return <Paper variant="outlined" sx={{p:2,my:2}}><Stack spacing={1.5}>
 <Typography variant="h6">Sample playground</Typography>
 <Typography color="text.secondary">Explore fictional holdings and research. Changes stay in this browser. Reset affects only the selected sample.</Typography>
 {verified?<Alert severity="info">Sign out of your verified account to enter a separate sample workspace. Your account data is not changed.</Alert>:<>
 {SAMPLE_PROFILES.map(profile=><Stack key={profile.id} spacing={.5}><Typography fontWeight={700}>{profile.name}</Typography><Typography variant="body2" color="text.secondary">{profile.description}</Typography><Stack direction="row" gap={1}><Button variant="outlined" disabled={busy||!enabled||active===profile.id} onClick={()=>enter(profile.id)}>{active===profile.id?'Active sample':'Explore '+profile.name}</Button><Button disabled={busy||!enabled} onClick={()=>setReset(profile.id)}>Reset</Button></Stack></Stack>)}
 {reset&&<Alert severity="warning" action={<Button disabled={busy} onClick={()=>enter(reset,true)}>Confirm reset</Button>}>Restore original sample and discard its edits? <Button onClick={()=>setReset(null)}>Cancel</Button></Alert>}
 {isSampleProfile(active)&&<Button onClick={()=>{leaveBrowserProfile();refreshIdentity('/');}}>Exit playground</Button>}
 </>}{error&&<Alert severity="warning">{error}</Alert>}
 </Stack></Paper>;
}
