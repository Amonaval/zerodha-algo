import { useState } from 'react';
import { Alert,Box,Button,Chip,Grid,MenuItem,Paper,Stack,Table,TableBody,TableCell,TableHead,TableRow,TextField,Typography } from '@mui/material';
import { MetricCard,FinancialTable } from '../../design-system/components';
import { usePrivateQuery,usePrivateScope } from '../../services/PrivateQueryProvider';
import { confirmPrivateWrite,invalidatePrivateFeatures } from '../../services/privateQuery';
import { readPersonal,writePersonal,paperRealized,filterPaper,paperReviewCsv } from '../../services/scopedPersonal';

function TradeRow({row,close,busy,readOnly,review}){
  const [exit,setExit]=useState('');
  return <TableRow>
    {review&&<TableCell>{row.openedAt.slice(0,10)}<br/>{row.closedAt?.slice(0,10)||'Open'}</TableCell>}
    <TableCell>{row.symbol}</TableCell><TableCell>{row.quantity}</TableCell><TableCell>₹{row.entryPrice}</TableCell>
    <TableCell>{row.exitPrice===null?'—':'₹'+row.exitPrice}</TableCell>
    <TableCell><Chip size="small" label={row.closedAt===null?'Open':'Closed'}/></TableCell>
    <TableCell>{row.closedAt===null?'—':'₹'+paperRealized([row])}</TableCell>
    <TableCell>{row.closedAt===null&&!readOnly&&<Stack direction="row" spacing={1}>
      <TextField size="small" label={'Exit price for '+row.symbol} value={exit} onChange={e=>setExit(e.target.value)} sx={{minWidth:130}} slotProps={{htmlInput:{inputMode:'decimal'}}}/>
      <Button disabled={busy||!exit} onClick={()=>close(row,exit)}>Close trade</Button>
    </Stack>}</TableCell>
  </TableRow>;
}
export default function ScopedPaperLedger({readOnly=false,review=false}){
  const scope=usePrivateScope();
  const query=usePrivateQuery('paper',{},context=>readPersonal('paper',context));
  const [form,setForm]=useState(()=>({id:crypto.randomUUID(),symbol:'',quantity:'',entryPrice:''}));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function write(action,body){
    if(busy)return false;setBusy(true);setError('');
    try{const next=await writePersonal(scope,'paper',action,body);return await confirmPrivateWrite(scope,'paper',{},next);}
    catch{setError('Paper trade change could not be confirmed. Review the refreshed records before retrying.');await invalidatePrivateFeatures(scope,['paper']);return false;}
    finally{setBusy(false);}
  }
  const rows=query.data?.rows;
  const [filter,setFilter]=useState({symbol:'',status:'all',from:'',to:''});
  const visible=rows?(review?filterPaper(rows,filter):rows):[];
  const filterBy=key=>event=>setFilter(old=>({...old,[key]:event.target.value}));
  function download(){
    if(scope.revoked||!rows)return;
    const url=URL.createObjectURL(new Blob([paperReviewCsv(visible)],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='equitysaar-paper-journal.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const set=key=>event=>setForm(old=>({...old,[key]:key==='symbol'?event.target.value.toUpperCase():event.target.value}));
  return <Paper variant="outlined" sx={{p:2,mb:2}}><Typography variant="h6" gutterBottom>Paper trading ledger</Typography>
    <Alert severity="info" sx={{mb:2}}>Manual simulated long trades only. Entry and exit prices are entered by you; no real order, automatic fill, live valuation, fees or capital enforcement.</Alert>
    {query.isError?<Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>Paper storage unavailable. Existing records have not been changed.</Alert>:!rows?<Typography>Loading paper records…</Typography>:<>
      <Grid container spacing={1.5} sx={{mb:2}}><Grid size={{xs:6,sm:4}}><MetricCard label="Open trades" value={rows.filter(row=>row.closedAt===null).length}/></Grid><Grid size={{xs:6,sm:4}}><MetricCard label="Closed trades" value={rows.filter(row=>row.closedAt!==null).length}/></Grid><Grid size={{xs:12,sm:4}}><MetricCard label="Realized gross paper P&L" value={'₹'+paperRealized(rows)}/></Grid></Grid>
      {!readOnly&&<Box component="form" onSubmit={async event=>{event.preventDefault();if(await write('open',form))setForm({id:crypto.randomUUID(),symbol:'',quantity:'',entryPrice:''});}} sx={{display:'flex',flexWrap:'wrap',gap:1,mb:2}}>
        <TextField size="small" label="Paper NSE symbol" required value={form.symbol} onChange={set('symbol')} slotProps={{htmlInput:{maxLength:20}}}/>
        <TextField size="small" label="Paper quantity" required value={form.quantity} onChange={set('quantity')} slotProps={{htmlInput:{inputMode:'decimal'}}}/>
        <TextField size="small" label="Paper entry price (₹)" required value={form.entryPrice} onChange={set('entryPrice')} slotProps={{htmlInput:{inputMode:'decimal'}}}/>
        <Button type="submit" variant="contained" disabled={busy||rows.length>=100}>Record paper trade</Button>
      </Box>}
      {error&&<Alert severity="error" sx={{mb:2}}>{error}</Alert>}
      {review&&<Stack spacing={1.5} sx={{mb:2}}>
        <Box sx={{display:'flex',gap:1,flexWrap:'wrap'}}>
          <TextField select size="small" label="Journal symbol" value={filter.symbol} onChange={filterBy('symbol')} sx={{minWidth:140}}>
            <MenuItem value="">All symbols</MenuItem>{[...new Set(rows.map(row=>row.symbol))].sort().map(symbol=><MenuItem key={symbol} value={symbol}>{symbol}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Journal status" value={filter.status} onChange={filterBy('status')} sx={{minWidth:140}}>
            {Object.entries({all:'All',open:'Open',closed:'Closed',win:'Wins',loss:'Losses',flat:'Break-even'}).map(([value,label])=><MenuItem key={value} value={value}>{label}</MenuItem>)}
          </TextField>
          <TextField size="small" type="date" label="Opened from (UTC)" value={filter.from} onChange={filterBy('from')} slotProps={{inputLabel:{shrink:true}}}/>
          <TextField size="small" type="date" label="Opened to (UTC)" value={filter.to} onChange={filterBy('to')} slotProps={{inputLabel:{shrink:true}}}/>
          <Button disabled={!visible.length||query.isError} onClick={download}>Export filtered paper CSV</Button>
        </Box>
        {filter.from&&filter.to&&filter.from>filter.to&&<Alert severity="warning">Start date must not be after end date.</Alert>}
        <Typography variant="caption">Showing {visible.length} of {rows.length} paper trades. Summary above covers all trades.</Typography>
      </Stack>}
      {rows.length===0?<Typography color="text.secondary">No paper trades yet.</Typography>:visible.length===0?<Typography color="text.secondary">No trades match these filters.</Typography>:<FinancialTable><Table size="small"><TableHead><TableRow>{[...(review?['Opened / closed (UTC)']:[]),'Symbol','Quantity','Entry','Exit','Status','Gross P&L','Action'].map(label=><TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{visible.map(row=><TradeRow key={row.id} row={row} review={review} busy={busy} readOnly={readOnly} close={(item,exitPrice)=>write('close',{id:item.id,revision:item.revision,exitPrice})}/>)}</TableBody></Table></FinancialTable>}
    </>}
  </Paper>;
}
