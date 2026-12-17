import {useState} from 'react';
import {Alert,Box,Button,Grid,MenuItem,Paper,Stack,Table,TableBody,TableCell,TableHead,TableRow,TextField,Typography} from '@mui/material';
import {PageHeader,MetricCard,FinancialTable} from '../../design-system/components';
import {usePrivateQuery} from '../../services/PrivateQueryProvider';
import {readPersonal} from '../../services/scopedPersonal';
import {simulateSavedDraft} from '../../services/scopedBacktest';

export default function ScopedBacktest(){
  const query=usePrivateQuery('rules',{},context=>readPersonal('rules',context));
  const drafts=query.isError?[]:(query.data?.rows||[]).filter(row=>row.kind==='strategy');
  const [form,setForm]=useState({id:'',capital:'100000',slippageBps:'10',fee:'20',csv:''});
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const draft=drafts.find(row=>row.id===form.id);
  const supported=draft&&['price_above','price_below'].includes(draft.condition);
  function set(key,value){setForm(old=>({...old,[key]:value}));setResult(null);setError('');}
  function run(event){
    event.preventDefault();setResult(null);setError('');
    if(!supported)return;
    try{const {revision,...definition}=draft;setResult({revision,data:simulateSavedDraft({...form,draft:definition})});}
    catch{setError('Check the CSV format, ordered unique dates, OHLC bounds, positive prices, whole-share quantity, capital, fee and slippage. At least 3 and at most 2,000 daily candles are required.');}
  }
  const visible=result&&draft?.revision===result.revision?result.data:null;
  return <Box>
    <PageHeader title="Backtesting" description="Test a saved strategy using your own daily price history."/>
    <Typography variant="body2" color="text.secondary" sx={{mb:2}}>Local research simulation · Single-stock long price conditions only · No real orders or provider requests.</Typography>
    {query.isError?<Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>{query.error?.message==='rules_storage_not_configured'?'Saved-strategy storage has not been installed for this account. Ask the administrator to complete rules-storage setup.':'Could not load strategy drafts. Retry to continue.'}</Alert>:!query.data?<Typography>Loading strategy drafts…</Typography>:<Paper variant="outlined" sx={{p:2,mb:2}}>
      <Stack component="form" spacing={2} onSubmit={run}>
        <TextField select label="Backtest strategy draft" value={draft?form.id:''} onChange={event=>set('id',event.target.value)}>
          <MenuItem value="">Select a saved draft</MenuItem>{drafts.map(row=><MenuItem key={row.id} value={row.id}>{row.name} · {row.exchange}:{row.symbol}</MenuItem>)}
        </TextField>
        {!drafts.length&&<Typography>No saved strategy drafts. Create one in Strategy builder first.</Typography>}
        {draft&&<Typography variant="body2">{draft.condition} {draft.threshold} · Quantity {draft.quantity} · Stop {draft.stopLoss}% · Target {draft.takeProfit}%</Typography>}
        {draft&&!supported&&<Alert severity="warning">This condition requires indicator data and is not supported by the local simulation.</Alert>}
        <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',md:'repeat(3,minmax(0,1fr))'},gap:2}}>
          {Object.entries({capital:'Starting capital (₹)',slippageBps:'Slippage (basis points per side)',fee:'Fee per fill (₹)'}).map(([key,label])=><TextField key={key} size="small" label={label} value={form[key]} onChange={event=>set(key,event.target.value)}/>)}
        </Box>
        <Typography variant="body2">Paste daily OHLCV CSV for the selected instrument, using data you are permitted to use. Header: date,open,high,low,close,volume. Dates must be ascending (YYYY-MM-DD). The file stays in this page; its provenance and corporate-action adjustments are not independently verified.</Typography>
        <TextField label="Daily OHLCV CSV" multiline minRows={5} maxRows={12} value={form.csv} onChange={event=>set('csv',event.target.value)} slotProps={{htmlInput:{maxLength:250000}}}/>
        <Box component="details"><Typography component="summary" sx={{cursor:'pointer',fontWeight:600}}>Simulation assumptions</Typography><Typography variant="body2" color="text.secondary">Signals use completed closes and fill at the next open; adverse stop wins if both levels are touched; gaps use conservative fills. No final-bar entry. Fixed whole-share quantity, supplied fees and slippage, daily close drawdown; taxes, liquidity, dividends and intraday path are not modeled.</Typography></Box>
        <Button type="submit" variant="contained" sx={{alignSelf:'flex-start'}} disabled={!supported||!form.csv||query.isFetching}>Run local backtest</Button>
        {error&&<Alert severity="warning">{error}</Alert>}
      </Stack>
    </Paper>}
    {visible&&<Paper variant="outlined" sx={{p:2}}>
      <Typography variant="h6">Simulation results</Typography>
      <Typography variant="body2">User-supplied, unverified candles · {visible.exchange}:{visible.symbol} · {visible.from} to {visible.to} · {visible.bars} bars</Typography>
      <Grid container spacing={2} sx={{my:1}}>
        {Object.entries({'Completed simulated trades':visible.trades.length,'Ending simulated capital':'₹'+visible.final,'Net simulated P&L':'₹'+visible.net,'Return':visible.returnPct+'%','Close-based drawdown':visible.drawdownPct+'%','Wins / losses / flat':visible.wins+' / '+visible.losses+' / '+visible.flat}).map(([label,value])=><Grid key={label} size={{xs:6,md:4}}><MetricCard label={label} value={value}/></Grid>)}
      </Grid>
      <Typography variant="caption">Skipped entries for insufficient cash: {visible.skipped}. No result implies future returns.</Typography>
      {visible.trades.length?<FinancialTable><Table size="small" aria-label="Simulated trades"><TableHead><TableRow>{['Entry date','Exit date','Entry ₹','Exit ₹','P&L ₹','Reason'].map(label=><TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{visible.trades.map((row,index)=><TableRow key={index}>{[row.entryDate,row.exitDate,row.entry,row.exit,row.pnl,row.reason].map((value,i)=><TableCell key={i}>{value}</TableCell>)}</TableRow>)}</TableBody></Table></FinancialTable>:<Typography>No simulated trades completed.</Typography>}
    </Paper>}
  </Box>;
}
