import {useState} from 'react';
import {Alert,Box,Button,Paper,Stack,Table,TableBody,TableCell,TableHead,TableRow,TextField,Typography} from '@mui/material';
import {PageHeader,FinancialTable} from '../../design-system/components';
import {usePrivateQuery} from '../../services/PrivateQueryProvider';
import {readScopedResearch,filterObservedStocks} from '../../services/scopedResearch';
import {signedPct} from '../../account/marketPulseMath';
import {rupees} from '../../account/portfolioCostMath';

const empty={symbol:'',priceMin:'',priceMax:'',volumeMin:'',rsiMin:'',rsiMax:''};
export default function ScopedStockFilter(){
  const query=usePrivateQuery('research-observations',{},readScopedResearch);
  const [form,setForm]=useState(empty);
  const [applied,setApplied]=useState(null);
  const [error,setError]=useState('');
  const model=query.data;
  const result=model&&applied&&!query.isError?filterObservedStocks(model,applied):null;
  function submit(event){
    event.preventDefault();
    if(!model)return;
    try{const filters={...form,all:event.nativeEvent.submitter?.value==='all'};filterObservedStocks(model,filters);setApplied(filters);setError('');}
    catch{setError('Enter valid positive price bounds, a whole nonnegative volume, RSI between 0 and 100 and an optional NSE symbol.');}
  }
  return <Box>
    <PageHeader title="Stock filter" description="Filter your saved holdings and watchlist using available end-of-day observations." actions={<Button variant="outlined" disabled={query.isFetching} onClick={()=>query.refetch()}>Refresh observations</Button>}/>
    <Alert severity="info" sx={{mb:2}}>Search your saved stocks or the full supplied sample. A missing indicator is excluded when its filter is active.</Alert>
    {query.isError?<Alert severity="warning">Research data could not be loaded. No result is confirmed.</Alert>:!model?<Typography>Loading saved research universe…</Typography>:<Stack spacing={2}>
      <Paper variant="outlined" sx={{p:2}}>
        <Typography>Personal research universe: {model.brief.uniqueCount} distinct stocks</Typography>
        <Typography variant="caption" color="text.secondary">{model.market?(model.market.synthetic?'Synthetic demo · ':'')+model.market.source+' · Close '+model.market.session+' · Not live quotes':'No approved market observations available.'}</Typography>
        {model.market?.stale&&<Alert severity="warning">Historical or stale observations are excluded.</Alert>}
        <Box component="form" onSubmit={submit} sx={{display:'flex',flexWrap:'wrap',gap:1,mt:2}}>
          {Object.entries({symbol:'Filter NSE symbol',priceMin:'Minimum close (₹)',priceMax:'Maximum close (₹)',volumeMin:'Minimum volume (shares)',rsiMin:'Minimum RSI',rsiMax:'Maximum RSI'}).map(([key,label])=><TextField key={key} size="small" label={label} value={form[key]} onChange={event=>setForm(old=>({...old,[key]:event.target.value}))}/>)}
          <Button variant="contained" type="submit">Search saved stocks</Button>
          <Button variant="outlined" type="submit" value="all" disabled={!model.universe.length}>Search supplied universe</Button>
          <Button onClick={()=>{setForm(empty);setApplied(null);setError('');}}>Reset</Button>
        </Box>
        {error&&<Alert severity="warning" sx={{mt:1}}>{error}</Alert>}
      </Paper>
      {result&&<Paper variant="outlined" sx={{p:2}}>
        <Typography>Evaluated {result.evaluated} / {result.total} selected stocks · {result.rows.length} matches</Typography>
        {!result.complete&&<Alert severity="warning">Evaluation is incomplete or empty. Uncovered stocks are not treated as non-matches.</Alert>}
        {result.rows.length>0?<FinancialTable><Table size="small" aria-label="Filtered saved stocks"><TableHead><TableRow>{['Symbol','Close','Change','Volume','RSI'].map(label=><TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{result.rows.map(row=><TableRow key={row.symbol}><TableCell>{row.symbol} · {row.discovery?'Discovery':row.owned?'Owned':'Watchlist'}</TableCell><TableCell>{rupees(row.close*10000n)}</TableCell><TableCell>{signedPct(row.changePct)}</TableCell><TableCell>{row.volume??'Unavailable'}</TableCell><TableCell>{row.rsi?.toFixed(1)??'Unavailable'}</TableCell></TableRow>)}</TableBody></Table></FinancialTable>:<Typography color="text.secondary">No confirmed matches.</Typography>}
      </Paper>}
    </Stack>}
  </Box>;
}
