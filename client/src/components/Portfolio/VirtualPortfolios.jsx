import { useState } from 'react';
import { Alert,Box,Button,Dialog,DialogActions,DialogContent,DialogTitle,Paper,Stack,Table,TableBody,TableCell,TableHead,TableRow,TextField,Typography } from '@mui/material';
import { FinancialTable,MetricCard } from '../../design-system/components';
import { usePrivateQuery,usePrivateScope } from '../../services/PrivateQueryProvider';
import { confirmPrivateWrite,invalidatePrivateFeatures } from '../../services/privateQuery';
import { readPersonal,writePersonal } from '../../services/scopedPersonal';
import { validateVirtual } from '../../services/browserWorkspace';
import { recordedCost } from '../../services/scopedHoldings';

function VirtualEditor({row,save,remove,busy}){
  const [name,setName]=useState(row.name);
  const [position,setPosition]=useState({symbol:'',quantity:'',avgPrice:''});
  const [observation,setObservation]=useState({date:'',value:''});
  const [confirm,setConfirm]=useState(false);
  const [error,setError]=useState('');
  const {revision,...base}=row;
  const update=async patch=>{
    setError('');
    try{await save(validateVirtual({...base,...patch}),revision);}
    catch(e){setError(e.message||'Invalid input');}
  };
  const latest=row.observations.at(-1);
  return <Paper variant="outlined" sx={{p:2,mb:2}}><Stack spacing={1.5}>
    <Typography component="h3" variant="subtitle1">{row.name}</Typography>
    {error&&<Alert severity="warning">{error}</Alert>}
    <Box component="form" onSubmit={e=>{e.preventDefault();update({name:name.trim()});}} sx={{display:'flex',gap:1,flexWrap:'wrap'}}>
      <TextField size="small" label={'Rename '+row.name} value={name} onChange={e=>setName(e.target.value)} slotProps={{htmlInput:{maxLength:60}}}/>
      <Button type="submit" disabled={busy||!name.trim()||name.trim()===row.name}>Rename</Button>
    </Box>
    <Box sx={{display:'flex',gap:1,flexWrap:'wrap'}}><MetricCard label="Virtual basket acquisition cost" value={'₹'+recordedCost(row.positions)}/><MetricCard label="Latest manual valuation" value={latest?'₹'+latest.value:'—'} detail={latest?.date}/></Box>
    <Box component="form" onSubmit={e=>{e.preventDefault();update({positions:[...row.positions.filter(item=>item.symbol!==position.symbol),position]});}} sx={{display:'flex',flexWrap:'wrap',gap:1}}>
      <TextField required size="small" label="Virtual NSE symbol" value={position.symbol} onChange={e=>setPosition(old=>({...old,symbol:e.target.value.toUpperCase()}))}/>
      <TextField required size="small" label="Virtual quantity" value={position.quantity} onChange={e=>setPosition(old=>({...old,quantity:e.target.value}))}/>
      <TextField required size="small" label="Virtual average price (₹)" value={position.avgPrice} onChange={e=>setPosition(old=>({...old,avgPrice:e.target.value}))}/>
      <Button type="submit" disabled={busy}>Save virtual holding</Button>
    </Box>
    {row.positions.length>0&&<FinancialTable><Table size="small"><TableHead><TableRow>{['Symbol','Quantity','Average price','Action'].map(label=><TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{row.positions.map(item=><TableRow key={item.symbol}><TableCell>{item.symbol}</TableCell><TableCell>{item.quantity}</TableCell><TableCell>₹{item.avgPrice}</TableCell><TableCell><Button onClick={()=>setPosition(item)} disabled={busy}>Edit</Button><Button disabled={busy} onClick={()=>update({positions:row.positions.filter(p=>p.symbol!==item.symbol)})}>Remove {item.symbol}</Button></TableCell></TableRow>)}</TableBody></Table></FinancialTable>}
    <Typography variant="subtitle2">Dated tracker observations</Typography>
    <Box component="form" onSubmit={e=>{e.preventDefault();update({observations:[...row.observations.filter(item=>item.date!==observation.date),observation]});}} sx={{display:'flex',gap:1,flexWrap:'wrap'}}>
      <TextField size="small" required type="date" label="Observation date" value={observation.date} onChange={e=>setObservation(old=>({...old,date:e.target.value}))} slotProps={{inputLabel:{shrink:true}}}/>
      <TextField size="small" required label="Observed value (₹)" value={observation.value} onChange={e=>setObservation(old=>({...old,value:e.target.value}))}/>
      <Button type="submit" disabled={busy}>Save observation</Button>
    </Box>
    {row.observations.length>0&&<FinancialTable><Table size="small"><TableHead><TableRow><TableCell>Date</TableCell><TableCell>Entered valuation</TableCell><TableCell>Action</TableCell></TableRow></TableHead><TableBody>{row.observations.map(item=><TableRow key={item.date}><TableCell>{item.date}</TableCell><TableCell>₹{item.value}</TableCell><TableCell><Button disabled={busy} onClick={()=>setObservation(item)}>Edit</Button><Button disabled={busy} onClick={()=>update({observations:row.observations.filter(p=>p.date!==item.date)})}>Remove observation</Button></TableCell></TableRow>)}</TableBody></Table></FinancialTable>}
    <Button color="error" disabled={busy} onClick={()=>setConfirm(true)}>Delete virtual portfolio</Button>
    <Dialog open={confirm} onClose={()=>setConfirm(false)}><DialogTitle>Delete {row.name}?</DialogTitle><DialogContent>Only this hypothetical basket and its tracker observations will be deleted. Actual holdings and paper trades stay unchanged.</DialogContent><DialogActions><Button onClick={()=>setConfirm(false)}>Cancel</Button><Button color="error" disabled={busy} onClick={()=>{setConfirm(false);remove(row);}}>Confirm delete</Button></DialogActions></Dialog>
  </Stack></Paper>;
}
export default function VirtualPortfolios(){
  const scope=usePrivateScope();
  const query=usePrivateQuery('virtual',{},context=>readPersonal('virtual',context));
  const [name,setName]=useState('');
  const [draftId,setDraftId]=useState(()=>crypto.randomUUID());
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function write(action,body){
    if(busy)return false;
    setBusy(true);setError('');
    try{const next=await writePersonal(scope,'virtual',action,body);return await confirmPrivateWrite(scope,'virtual',{},next);}
    catch{setError('Change could not be confirmed. Review the refreshed portfolio before retrying.');await invalidatePrivateFeatures(scope,['virtual']);return false;}
    finally{setBusy(false);}
  }
  async function create(e){
    e.preventDefault();setError('');
    try{
      const portfolio=validateVirtual({id:draftId,name:name.trim(),positions:[],observations:[]});
      if(await write('save',{portfolio,revision:null})){setName('');setDraftId(crypto.randomUUID());}
    }catch(e){setError(e.message);}
  }
  return <Paper variant="outlined" sx={{p:2,mb:3}}>
    <Typography component="h2" variant="h6" gutterBottom>Virtual portfolios and tracker</Typography>
    <Typography variant="body2" color="text.secondary" sx={{mb:2}}>Build up to 10 named hypothetical baskets, separate from your actual holdings and paper trades. Enter dated valuations manually. Observations are not investment returns and do not account for cash flows.</Typography>
    {query.isError?<Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>Virtual portfolio storage unavailable. Existing data is unchanged.</Alert>:!query.data?<Typography>Loading virtual portfolios…</Typography>:<>
      <Box component="form" onSubmit={create} sx={{display:'flex',gap:1,flexWrap:'wrap',mb:2}}><TextField required size="small" label="Virtual portfolio name" value={name} onChange={e=>setName(e.target.value)} slotProps={{htmlInput:{maxLength:60}}}/><Button type="submit" variant="contained" disabled={busy||!name.trim()||query.data.rows.length>=10||query.data.rows.some(row=>row.id===draftId)}>Create virtual portfolio</Button></Box>
      {error&&<Alert severity="error" sx={{mb:2}}>{error}</Alert>}
      {query.data.rows.map(row=><VirtualEditor key={row.id+row.revision} row={row} busy={busy} save={(portfolio,revision)=>write('save',{portfolio,revision})} remove={item=>write('remove',{id:item.id,revision:item.revision})}/>)}
    </>}
  </Paper>;
}
