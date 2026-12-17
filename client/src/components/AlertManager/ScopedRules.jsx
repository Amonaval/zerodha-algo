import {useState} from 'react';
import {Alert,Box,Button,Checkbox,FormControlLabel,MenuItem,Paper,Stack,Table,TableBody,TableCell,TableHead,TableRow,TextField,Typography} from '@mui/material';
import {PageHeader,FinancialTable} from '../../design-system/components';
import {usePrivateQuery,usePrivateScope} from '../../services/PrivateQueryProvider';
import {confirmPrivateWrite,invalidatePrivateFeatures} from '../../services/privateQuery';
import {readPersonal,writePersonal} from '../../services/scopedPersonal';
import {validateRule,RULE_CAP} from '../../services/rulesContract';

const labels={price_above:'Price above (₹)',price_below:'Price below (₹)',volume_spike:'Volume exceeds (shares)',buyer_imbalance:'Buyer imbalance above (%)',rsi_above:'RSI above',rsi_below:'RSI below'};
const blank=kind=>({id:crypto.randomUUID(),kind,name:'',symbol:'',exchange:'NSE',condition:'price_above',threshold:'',...(kind==='alert'?{enabled:true}:{quantity:'1',stopLoss:'2',takeProfit:'5'})});
export default function ScopedRules({kind}){
  const alert=kind==='alert';
  const query=usePrivateQuery('rules',{},context=>readPersonal('rules',context));
  const scope=usePrivateScope();
  const [form,setForm]=useState(()=>blank(kind));
  const [revision,setRevision]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [remove,setRemove]=useState(null);
  const rows=query.data?.rows?.filter(row=>row.kind===kind);
  const field=key=>event=>setForm(old=>({...old,[key]:key==='symbol'?event.target.value.toUpperCase():event.target.value}));
  function reset(){setForm(blank(kind));setRevision(null);setError('');}
  async function write(action,body){
    if(busy)return false;
    setBusy(true);setError('');
    try{return await confirmPrivateWrite(scope,'rules',{},await writePersonal(scope,'rules',action,body));}
    catch{setError('Could not confirm the change. Refresh and review your saved rules before retrying.');await invalidatePrivateFeatures(scope,['rules']);return false;}
    finally{setBusy(false);}
  }
  async function save(event){
    event.preventDefault();
    let rule;
    try{rule=validateRule({...form,name:form.name.trim()});}
    catch{setError('Review the name, symbol, condition and numerical limits.');return;}
    if(await write('save',{rule,revision}))reset();
  }
  return <Box>
    <PageHeader title={alert?'Alerts':'Strategy builder'} description={alert?'Save price and volume conditions for review.':'Create and manage strategy drafts for research and local backtesting.'}/>
    <Typography variant="body2" color="text.secondary" sx={{mb:2}}>{alert?'Saved conditions only — live monitoring and notifications are not enabled.':'Single-stock, single-condition drafts. Price conditions can be tested in Backtesting; no real orders are executed.'}</Typography>
    {query.isError?<Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>{query.error?.message==='rules_storage_not_configured'?'Saved-rule storage has not been installed for this account. Ask the administrator to complete the rules-storage setup.':'Could not load your saved rules. Retry; existing records have not been changed.'}</Alert>:!rows?<Typography>Loading saved rules…</Typography>:<Stack spacing={2}>
      <Paper variant="outlined" sx={{p:2}}>
        <Typography variant="h6">{revision?'Edit saved rule':alert?'Create alert definition':'Create strategy draft'}</Typography>
        <Box component="form" onSubmit={save} sx={{display:'grid',gridTemplateColumns:{xs:'minmax(0,1fr)',sm:'repeat(2,minmax(0,1fr))',lg:'repeat(3,minmax(0,1fr))'},gap:2,mt:2}}>
          <TextField size="small" label={alert?'Alert name':'Strategy name'} required value={form.name} onChange={field('name')} slotProps={{htmlInput:{maxLength:60}}}/>
          <TextField size="small" label="Rule symbol" required value={form.symbol} onChange={field('symbol')} slotProps={{htmlInput:{maxLength:20}}}/>
          <TextField select size="small" label="Exchange" value={form.exchange} onChange={field('exchange')} sx={{minWidth:100}}>{['NSE','BSE'].map(value=><MenuItem key={value} value={value}>{value}</MenuItem>)}</TextField>
          <TextField select size="small" label="Condition" value={form.condition} onChange={field('condition')} sx={{minWidth:180}}>{Object.entries(labels).filter(([key])=>!alert||!key.startsWith('rsi')).map(([value,label])=><MenuItem key={value} value={value}>{label}</MenuItem>)}</TextField>
          <TextField size="small" label="Rule threshold" required value={form.threshold} onChange={field('threshold')} slotProps={{htmlInput:{inputMode:'decimal'}}}/>
          {alert?<FormControlLabel control={<Checkbox checked={form.enabled} onChange={event=>setForm(old=>({...old,enabled:event.target.checked}))}/>} label="Marked for review"/>:<>
            <TextField size="small" label="Planned quantity" required value={form.quantity} onChange={field('quantity')}/>
            <TextField size="small" label="Stop loss (%)" required value={form.stopLoss} onChange={field('stopLoss')}/>
            <TextField size="small" label="Take profit (%)" required value={form.takeProfit} onChange={field('takeProfit')}/>
          </>}
          <Stack direction="row" gap={1} sx={{gridColumn:'1 / -1',flexWrap:'wrap'}}><Button type="submit" variant="contained" disabled={busy||(!revision&&rows.length>=RULE_CAP)}>{alert?'Save alert definition':'Save strategy draft'}</Button>
          {revision&&<Button disabled={busy} onClick={reset}>Cancel edit</Button>}</Stack>
        </Box>
        {error&&<Alert severity="error" sx={{mt:2}}>{error}</Alert>}
      </Paper>
      <Typography variant="body2">{rows.length} / {RULE_CAP} saved {alert?'alerts':'strategies'}</Typography>
      {rows.length===0?<Typography color="text.secondary">No saved {alert?'alerts':'strategies'} yet.</Typography>:<FinancialTable><Table size="small"><TableHead><TableRow>{['Name','Symbol','Condition','Threshold','Details','Actions'].map(label=><TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
        <TableBody>{rows.map(row=><TableRow key={row.id}><TableCell>{row.name}</TableCell><TableCell>{row.exchange}:{row.symbol}</TableCell><TableCell>{labels[row.condition]}</TableCell><TableCell>{row.threshold}</TableCell><TableCell>{alert?(row.enabled?'Marked for review':'Paused'):row.quantity+' qty · '+row.stopLoss+'% stop · '+row.takeProfit+'% target'}</TableCell><TableCell>
          <Button disabled={busy} onClick={()=>{const {revision,...value}=row;setForm(value);setRevision(revision);setError('');}}>Edit {row.name}</Button>
          {remove===row.id?<><Button disabled={busy} onClick={async()=>{if(await write('remove',{id:row.id,revision:row.revision})){setRemove(null);if(form.id===row.id)reset();}}}>Confirm remove</Button><Button onClick={()=>setRemove(null)}>Cancel removal</Button></>:<Button disabled={busy} onClick={()=>setRemove(row.id)}>Remove {row.name}</Button>}
        </TableCell></TableRow>)}</TableBody>
      </Table></FinancialTable>}
    </Stack>}
  </Box>;
}
