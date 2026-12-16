import {useState} from 'react';
import {Alert,Box,Button,Paper,Stack,Table,TableBody,TableCell,TableHead,TableRow,Typography} from '@mui/material';
import {PageHeader,FinancialTable} from '../../design-system/components';
import {usePrivateQuery} from '../../services/PrivateQueryProvider';
import {readScopedResearch,scanObservations} from '../../services/scopedResearch';
import {signedPct} from '../../account/marketPulseMath';
import {rupees} from '../../account/portfolioCostMath';
import Attention from '../../account/Attention';

export default function ScopedResearch({priority=false}){
  const query=usePrivateQuery('research-observations',{},readScopedResearch);
  const [rule,setRule]=useState('price');
  const model=query.data;
  const result=model?scanObservations(model,rule):null;
  return <Box>
    <PageHeader title={priority?'Research priority':'Market scanner'} description="Review observations for your saved holdings and followed stocks."
      actions={<Button variant="outlined" disabled={query.isFetching} onClick={()=>query.refetch()}>Refresh observations</Button>}/>
    <Alert severity="info" sx={{mb:2}}>Daily observations only. Continuous watches, VWAP and order flow require an authorized intraday feed.</Alert>
    {query.isError?<Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>Research observations could not be loaded. No scan result is confirmed.</Alert>:!model?<Typography>Loading saved research universe…</Typography>:<Paper variant="outlined" sx={{p:2}}>
      <Stack spacing={2}>
        <Typography fontWeight={600}>Personal research universe: {model.brief.uniqueCount} distinct stocks</Typography>
        {model.market?<Typography variant="caption" color="text.secondary">{model.market.synthetic?'Synthetic demo · ':''}{model.market.source} · Close {model.market.session} vs {model.market.previousSession} · Not live quotes</Typography>:<Alert severity="info">No approved market observations available for this workspace. Saved holdings and watchlist remain available.</Alert>}
        {model.market?.stale&&<Alert severity="warning">Supplied observations are historical or stale; no current scan is evaluated.</Alert>}
        {!priority&&model.market?.scans?.length>0&&<Box>
          <Typography variant="h6">Market scan templates</Typography>
          <Typography variant="caption">Coverage across {model.universe.length} supplied instruments. A missing indicator leaves the template unevaluated.</Typography>
          {model.market.scans.map(scan=><Typography key={scan.id} variant="body2">{scan.name} · {scan.evaluated} evaluated · {scan.evaluated?scan.matches.join(', ')||'No matches':'Required observations unavailable'}</Typography>)}
        </Box>}
        {priority?<Attention pulse={model.pulse}/>:<>
          <Stack direction="row" sx={{flexWrap:'wrap',gap:1}}>
            <Button variant={rule==='price'?'contained':'outlined'} aria-pressed={rule==='price'} onClick={()=>setRule('price')}>Close move ≥ 3%</Button>
            <Button variant={rule==='volume'?'contained':'outlined'} aria-pressed={rule==='volume'} onClick={()=>setRule('volume')}>Volume ≥ 2× average</Button>
          </Stack>
          <Typography variant="body2">Evaluated {result.evaluated} / {result.total} saved stocks for this rule.</Typography>
          {result.rows.length>0?<FinancialTable><Table size="small" aria-label="Observed scanner matches"><TableHead><TableRow>
            {['Stock','Close','Change','Volume / average'].map(label=><TableCell key={label}>{label}</TableCell>)}
          </TableRow></TableHead><TableBody>{result.rows.map(row=><TableRow key={row.symbol}>
            <TableCell>{row.symbol} · {row.owned?'Owned':'Watchlist'}</TableCell>
            <TableCell>{rupees(row.close*10000n)}</TableCell><TableCell>{signedPct(row.changePct)}</TableCell>
            <TableCell>{row.volumeRatio===null?'Unavailable':row.volumeRatio.toFixed(2)+'×'}</TableCell>
          </TableRow>)}</TableBody></Table></FinancialTable>:<Alert severity={result.complete?'info':'warning'}>{result.complete?'No saved stock crossed this threshold.':'No threshold matches confirmed; evaluation is incomplete.'}</Alert>}
          {!result.complete&&result.rows.length>0&&<Alert severity="warning">Matches are partial; unevaluated stocks may also meet this condition.</Alert>}
        </>}
        <Typography variant="caption" color="text.secondary">Observations are research cues, not trading signals. Uncovered stocks are not treated as non-matches. No provider refresh, background scan or notification is started.</Typography>
      </Stack>
    </Paper>}
  </Box>;
}
