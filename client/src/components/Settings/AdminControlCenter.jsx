import {useState} from 'react';
import {Alert,Box,Button,FormControlLabel,Paper,Stack,Switch,Typography,Tooltip,IconButton} from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import {accountApi} from '../../account/api';
const labels={
 dailyResearch:['Yahoo daily research','Controls the Yahoo daily provider. Existing authorization and rate limits still apply.'],
 scheduledRefresh:['Scheduled stock refresh','Allows the weekday 08:30 and 16:30 IST background stock refresh.'],
 requestedResearch:['Requested-symbol research','Allows the common research API to request eligible saved symbols. Turning this off disables that route.'],
 diagnostics:['Provider diagnostics','Write sanitized cache and request events to logs/market-data.log.'],
 guestAccess:['Guest registration','Allow new guest profiles if the bootstrap configuration also permits it.'],
 namedSignup:['Named profile registration','Allow new named profiles under the existing invite-code policy.'],
 personalBroker:['Configured Zerodha connector','Permit the configured read-only broker connector. Provider approval and owner binding remain mandatory.'],
 samplePlayground:['Sample playground','Offer isolated practice workspaces.']
};
export default function AdminControlCenter({session}){
 const [data,setData]=useState(null),[flags,setFlags]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function run(save=false){
  if(busy)return;setBusy(true);setError('');setNotice('');
  try{const value=save?await accountApi.saveControls(session,{revision:data.revision,flags}):await accountApi.controls(session);
    if(!value?.flags||!value?.bootstrap)throw Error('unavailable');
    setData(value);setFlags(value.flags);if(save)setNotice('Configuration saved. Refresh research to see changes.');
  }catch(e){setError(e.message==='conflict'?'Configuration changed. Reload before saving.':'Administration unavailable. Verify your founder session and backend configuration.');}
  finally{setBusy(false);}
 }
 return <Box><Typography variant="h4" component="h1" sx={{mb:2}}>Admin Control Center</Typography><Stack spacing={2}>
  <Alert severity="info">Local founder-only configuration. Provider rights, administrator identity, secret keys and database settings are protected bootstrap configuration.</Alert>
  <Button variant="outlined" disabled={busy} onClick={()=>run()}>{data?'Reload controls':'Open controls'}</Button>
  {error&&<Alert severity="warning">{error}</Alert>}{notice&&<Alert severity="success">{notice}</Alert>}
  {data&&<><Paper variant="outlined" sx={{p:2}}><Typography variant="h6">Launch controls</Typography>
  {Object.entries(labels).map(([key,[label,help]])=>Object.hasOwn(flags,key)&&<Stack key={key} direction="row" alignItems="center" justifyContent="space-between"><FormControlLabel label={label} control={<Switch checked={flags[key]} disabled={busy} onChange={(_,checked)=>setFlags(old=>({...old,[key]:checked}))}/>}/><Tooltip title={help}><IconButton aria-label={'Help: '+label}><InfoOutlined/></IconButton></Tooltip></Stack>)}
  <Button variant="contained" disabled={busy||JSON.stringify(flags)===JSON.stringify(data.flags)} onClick={()=>run(true)}>Save configuration</Button></Paper>
  <Paper variant="outlined" sx={{p:2}}><Typography variant="h6">Integration configuration</Typography>
  {Object.entries(data.bootstrap).map(([key,value])=><Typography key={key} variant="body2">{key.replace(/([A-Z])/g,' $1')}: {value?'Configured / acknowledged':'Not configured / not acknowledged'}</Typography>)}
  <Typography sx={{mt:1}}>Refresh windows: {data.refreshWindows.join(' and ')} IST</Typography>
  <Typography color="text.secondary" variant="body2">These statuses describe configuration, not successful connections. Credentials are never returned to the browser.</Typography></Paper></>}
 </Stack></Box>;
}
