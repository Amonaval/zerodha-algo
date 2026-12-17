import {useState} from 'react';
import {Alert,Box,Button,FormControlLabel,Paper,Stack,Switch,Typography,Tooltip,IconButton,TextField,MenuItem} from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import {accountApi} from '../../account/api';
const labels={
 dailyResearch:['Yahoo daily research','Controls the Yahoo daily provider. Existing authorization and rate limits still apply.'],
 scheduledRefresh:['Scheduled stock refresh','Allows the weekday 08:30 and 16:30 IST background stock refresh.'],
 requestedResearch:['Requested-symbol research','Allows the common research API to request eligible saved symbols. Turning this off disables that route.'],
 diagnostics:['Provider diagnostics','Write sanitized cache and request events to logs/market-data.log.'],
 guestAccess:['Guest registration','Allow new guest profiles if the bootstrap configuration also permits it.'],
 namedSignup:['Named profile registration','Allow new named profiles under the existing invite-code policy.'],
 personalBroker:['Personal Zerodha connector','Permit the founder’s configured read-only broker connector.'],
 memberBroker:['Invited member broker access','Permit explicitly granted members to connect their own Kite account. Provider approval and individual broker-ID binding remain mandatory.'],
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
  <Typography color="text.secondary" variant="body2">These statuses describe configuration, not successful connections. Credentials are never returned to the browser.</Typography></Paper><AccessPanel session={session}/><DiagnosticsPanel session={session}/></>}
 </Stack></Box>;
}

function AccessPanel({session}){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[name,setName]=useState(''),[kind,setKind]=useState('named'),[target,setTarget]=useState(''),[brokerUserId,setBrokerUserId]=useState('');
 async function run(body){
  if(busy)return;setBusy(true);setError('');
  try{const result=body?await accountApi.accessAction(session,body):await accountApi.accessRegistry(session);setData(result);}
  catch(e){setError('Access action rejected: '+e.message);}finally{setBusy(false);}
 }
 return <Paper variant="outlined" sx={{p:2}}><Stack spacing={2}><Typography variant="h6">Invitations and broker privileges</Typography>
 <Typography variant="body2" color="text.secondary">Invite codes are name-bound, expire in seven days and are shown only when created. Each member must use their own approved broker identity. Revoking a grant blocks subsequent reads.</Typography>
 <Button disabled={busy} onClick={()=>run()}>Load access registry</Button>{error&&<Alert severity="warning">{error}</Alert>}
 {data&&<><Stack direction={{xs:'column',sm:'row'}} spacing={1}><TextField label="New profile name" value={name} onChange={e=>setName(e.target.value)} size="small"/><Button disabled={busy||!name.trim()} onClick={()=>run({action:'invite',name:name.trim().toLowerCase()})}>Create invitation</Button></Stack>
 {data.issued&&<Alert severity="success">Invitation for {data.issued.name}: <strong>{data.issued.code}</strong> <Button onClick={()=>navigator.clipboard.writeText(data.issued.code).catch(()=>setError('Copy unavailable; select the code manually.'))}>Copy code</Button></Alert>}
 {data.invitations.map(row=><Stack key={row.name} direction="row" alignItems="center" justifyContent="space-between"><Typography>{row.name} · {row.state}</Typography><Button disabled={busy||row.state!=='pending'} onClick={()=>run({action:'revokeInvite',name:row.name})}>Revoke invite</Button></Stack>)}
 <Typography variant="subtitle1">Grant broker privilege</Typography><TextField select label="Identity type" value={kind} onChange={e=>setKind(e.target.value)}><MenuItem value="named">Registered named profile</MenuItem><MenuItem value="verified">Verified Supabase UUID</MenuItem></TextField>
 <TextField label="Profile name or UUID" value={target} onChange={e=>setTarget(e.target.value)}/><TextField label="Member's Kite user ID" value={brokerUserId} onChange={e=>setBrokerUserId(e.target.value)}/>
 <Button disabled={busy||!target.trim()||!brokerUserId.trim()} onClick={()=>run({action:'grant',kind,target:target.trim().toLowerCase(),brokerUserId:brokerUserId.trim().toUpperCase()})}>Grant access</Button>
 {data.grants.map(row=><Stack key={row.kind+':'+row.target} direction="row" alignItems="center" justifyContent="space-between"><Typography sx={{overflowWrap:'anywhere'}}>{row.target} ({row.kind}) · {row.brokerUserId}</Typography><Button disabled={busy} onClick={()=>run({action:'revokeGrant',kind:row.kind,target:row.target})}>Revoke</Button></Stack>)}</>}
 </Stack></Paper>;
}

function DiagnosticsPanel({session}){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function load(){
  setBusy(true);setError('');
  try{setData(await accountApi.diagnostics(session));}catch{setError('Could not read diagnostics.');}finally{setBusy(false);}
 }
 return <Paper variant="outlined" sx={{p:2}}><Stack spacing={1.5}><Typography variant="h6">Provider and cache diagnostics</Typography>
 <Typography variant="body2" color="text.secondary">Sanitized events from logs/market-data.log. Enable diagnostics above. No request credentials, portfolio contents or response payloads are shown.</Typography>
 <Button disabled={busy} onClick={load}>Refresh diagnostics</Button>{error&&<Alert severity="warning">{error}</Alert>}
 {data&&<><Typography variant="caption">{data.scope}</Typography><Box sx={{display:'flex',flexWrap:'wrap',gap:2}}>{Object.entries(data.counts).map(([key,count])=><Box key={key}><Typography variant="caption">{key}</Typography><Typography variant="h6">{count}</Typography></Box>)}</Box>
 {data.records.length===0?<Typography>No events recorded yet.</Typography>:<Box sx={{maxHeight:320,overflow:'auto'}}>{data.records.map((row,i)=><Box key={i} sx={{py:.75,borderBottom:1,borderColor:'divider'}}><Typography variant="body2">{row.provider} · {row.event} · {row.operation}</Typography><Typography variant="caption">{new Date(row.time).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST {row.status??''} {row.durationMs==null?'':row.durationMs+' ms'}</Typography></Box>)}</Box>}</>}
 </Stack></Paper>;
}
