import {useState} from 'react';
import {Alert,Box,Button,Paper,Stack,Table,TableBody,TableCell,TableHead,TableRow,Typography} from '@mui/material';
import {PageHeader,FinancialTable} from '../../design-system/components';
import {usePrivateScope} from '../../services/PrivateQueryProvider';
import {useInvestmentResearch} from '../../services/useInvestmentResearch';
import {scopedResearchModel,scanObservations} from '../../services/scopedResearch';
import {signedPct} from '../../account/marketPulseMath';
import {rupees} from '../../account/portfolioCostMath';
import Attention from '../../account/Attention';

export default function ScopedResearch({priority=false}){
  const scope=usePrivateScope();
  const {query,data,ownership,snapshot,market,brokerConfirmed}=useInvestmentResearch(scope);
  const [rule,setRule]=useState('price');
  const model=ownership?{...data,...scopedResearchModel({holdings:ownership.combined,watchlist:data.watchlist,market},
    {effective:!!snapshot,complete:ownership.complete.combined&&brokerConfirmed})}:null;
  const scans=model?.market?.stale===false?model.market.scans??[]:[];
  const available=scans.filter(scan=>scan.evaluated>0);
  const unavailable=scans.filter(scan=>!scan.evaluated);
  const result=model?scanObservations(model,rule):null;
  return <Box>
    <PageHeader title={priority?'Research priority':'Market scanner'} description="Find meaningful price and volume changes in your investments and watchlist."
      actions={<Button variant="outlined" disabled={query.isFetching} onClick={()=>query.refetch()}>Refresh observations</Button>}/>
    {(!brokerConfirmed||ownership?.complete.combined===false)&&<Alert severity="info" sx={{mb:2}}>Broker ownership review is incomplete. Results cover confirmed research stocks only.</Alert>}
    {query.isError?<Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>Research observations could not be loaded. No scan result is confirmed.</Alert>:!model?<Typography>Loading saved research universe…</Typography>:<Paper variant="outlined" sx={{p:2}}>
      <Stack spacing={2}>
        <Typography fontWeight={600}>Your stocks · {model.brief.uniqueCount} instruments</Typography>
        {model.market?<Typography variant="caption" color="text.secondary">{model.market.synthetic?'Synthetic demo · ':''}{model.market.source} · Close {model.market.session} vs {model.market.previousSession} · Not live quotes</Typography>:<Alert severity="info">No approved market observations available for this workspace. Saved holdings and watchlist remain available.</Alert>}
        {model.market?.stale&&<Alert severity="warning">Supplied observations are historical or stale; no current scan is evaluated.</Alert>}
        {priority?<Attention pulse={model.pulse}/>:<>
          <Stack direction="row" sx={{flexWrap:'wrap',gap:1}}>
            <Button variant={rule==='price'?'contained':'outlined'} aria-pressed={rule==='price'} onClick={()=>setRule('price')}>Close move ≥ 3%</Button>
            <Button variant={rule==='volume'?'contained':'outlined'} aria-pressed={rule==='volume'} onClick={()=>setRule('volume')}>Volume ≥ 2× average</Button>
          </Stack>
          <Typography variant="body2">{result.evaluated} of {result.total} stocks checked · {result.rows.length} matches</Typography>
          {result.rows.length>0?<FinancialTable minWidth={0}><Table size="small" aria-label="Observed scanner matches" sx={{'& th, & td':{px:{xs:.75,sm:1.5},whiteSpace:'normal'}}}><TableHead><TableRow>
            {['Stock','Close','Change','Vol. / avg.'].map(label=><TableCell key={label}>{label}</TableCell>)}
          </TableRow></TableHead><TableBody>{result.rows.map(row=><TableRow key={row.symbol}>
            <TableCell>{row.symbol} · {row.owned?'Owned':'Watchlist'}</TableCell>
            <TableCell>{rupees(row.close*10000n)}</TableCell><TableCell>{signedPct(row.changePct)}</TableCell>
            <TableCell>{row.volumeRatio===null?'Unavailable':row.volumeRatio.toFixed(2)+'×'}</TableCell>
          </TableRow>)}</TableBody></Table></FinancialTable>:<Alert severity={result.complete||result.total===0?'info':'warning'}>{result.total===0?'Add a holding or follow a stock to start personal scans.':result.complete?'No checked stock crossed this threshold.':'No threshold matches confirmed; evaluation is incomplete.'}</Alert>}
          {!result.complete&&result.rows.length>0&&<Alert severity="warning">Matches are partial; unevaluated stocks may also meet this condition.</Alert>}
        </>}
        {!priority&&scans.length>0&&<Box sx={{borderTop:1,borderColor:'divider',pt:2}}>
          <Typography variant="h6">Market-wide opportunities</Typography>
          <Typography variant="caption" color="text.secondary">{model.universe.length} supplied instruments · separate from your investments</Typography>
          {available.length?available.map(scan=><Paper key={scan.id} variant="outlined" sx={{p:1.5,mt:1}}>
            <Typography fontWeight={600}>{scan.name}</Typography>
            <Typography variant="body2">{scan.matches.length?scan.matches.join(', '):'No matches'}</Typography>
            <Typography variant="caption" color="text.secondary">{scan.evaluated} instruments checked</Typography>
          </Paper>):<Typography variant="body2" color="text.secondary">No market-wide template has sufficient data.</Typography>}
          {unavailable.length>0&&<Box component="details" sx={{mt:1}}><Typography component="summary" variant="body2" sx={{cursor:'pointer'}}>{unavailable.length} additional templates need more data</Typography>
            {unavailable.map(scan=><Typography key={scan.id} variant="body2" color="text.secondary">{scan.name}</Typography>)}
            <Typography variant="caption" color="text.secondary">Some templates require intraday data, VWAP, order flow or longer indicator history.</Typography>
          </Box>}
        </Box>}
        <Typography variant="caption" color="text.secondary">Daily research cues, not live signals. Missing coverage is not a non-match.</Typography>
      </Stack>
    </Paper>}
  </Box>;
}
