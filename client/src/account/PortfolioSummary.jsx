import { useState } from 'react';
import { Alert, Box, Button, LinearProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { allocation, rupees, summarizePortfolio, summarizeValuation } from './portfolioCostMath.js';
import { signedMoney,pct,signedPct } from './marketPulseMath.js';

const percent = value => value===null?'—':value.toFixed(2)+'%';
export default function PortfolioSummary({holdings,watchlist,market,embedded=false}) {
  const summary=summarizePortfolio(holdings,watchlist);
  const valuation=summarizeValuation(holdings,watchlist,market);
  const [showAllocations,setShowAllocations]=useState(!embedded);
  return <Paper variant="outlined" sx={{p:{xs:2,sm:3}}}><Stack spacing={2}>
    <Typography variant="h2">{embedded?'Acquisition-cost overview':'Portfolio intelligence'}</Typography>
    <Typography color="text.secondary">Based on saved workspace quantities and average acquisition prices. Allocation is by acquisition cost, not current market value.</Typography>
    {!summary.available?<Alert severity="warning">Saved holding values need review before totals can be calculated.</Alert>:<>
      <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(3,minmax(0,1fr))'},gap:2}}>
        <Box><Typography color="text.secondary" variant="body2">Recorded invested cost</Typography><Typography variant="h3" sx={{overflowWrap:'anywhere'}}>{rupees(summary.total)}</Typography></Box>
        <Box><Typography color="text.secondary" variant="body2">Largest holding by cost</Typography><Typography variant="h3">{percent(summary.largestWeight)}</Typography></Box>
        <Box><Typography color="text.secondary" variant="body2">Top five by cost</Typography><Typography variant="h3">{percent(summary.topFiveWeight)}</Typography></Box>
      </Box>
      {summary.rows.length>0&&<>
        <Typography variant="body2">{summary.rows.length} saved holding{summary.rows.length===1?'':'s'}.</Typography>
        {embedded&&<Button size="small" aria-expanded={showAllocations} sx={{alignSelf:'flex-start'}} onClick={()=>setShowAllocations(!showAllocations)}>{showAllocations?'Hide cost allocations':'Show cost allocations'}</Button>}
        {showAllocations&&<>
        <Typography fontWeight={600}>Largest allocations (up to 10)</Typography>
        <TableContainer><Table size="small" aria-label="Acquisition cost allocation"><TableHead><TableRow><TableCell>Stock</TableCell><TableCell align="right">Recorded cost</TableCell><TableCell>Cost allocation</TableCell></TableRow></TableHead><TableBody>
          {summary.rows.slice(0,10).map(row=>{const weight=allocation(row.cost,summary.total);return <TableRow key={row.symbol}><TableCell>{row.symbol}</TableCell><TableCell align="right">{rupees(row.cost)}</TableCell><TableCell><Stack spacing={.5}><Typography variant="body2">{percent(weight)}</Typography><LinearProgress variant="determinate" value={weight} aria-label={row.symbol+' acquisition cost allocation'}/></Stack></TableCell></TableRow>;})}
        </TableBody></Table></TableContainer>
        </>}
        <Typography variant="body2">{summary.untracked.length} of {summary.rows.length} holdings not on My Stocks. {embedded?'Track from Today or add them in My Stocks.':'Use Track in the holdings table to follow them.'}</Typography>
      </>}
      {!summary.rows.length&&<Typography color="text.secondary">Add holdings to see your recorded cost and concentration.</Typography>}
    </>}
    {valuation.available?<Stack spacing={1}>
      <Typography variant="h3">Value at supplied close</Typography>
      <Typography variant="caption" color="text.secondary">{market.synthetic?'Synthetic demo · ':''}{market.source} · {market.session} · {valuation.covered}/{valuation.total} holdings priced</Typography>
      {valuation.value!==null?<Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(3,minmax(0,1fr))'},gap:2}}>
        <Box><Typography variant="body2" color="text.secondary">Market value</Typography><Typography variant="h4">{rupees(valuation.value)}</Typography></Box>
        <Box><Typography variant="body2" color="text.secondary">Gain/loss against saved cost</Typography><Typography variant="h4">{signedMoney(valuation.profit)}</Typography><Typography variant="caption">{signedPct(pct(valuation.profit,valuation.coveredCost))}</Typography></Box>
        <Box><Typography variant="body2" color="text.secondary">Largest market-value weight</Typography><Typography variant="h4">{percent(valuation.largestWeight)}</Typography></Box>
      </Box>:<Alert severity="warning">Partial coverage only: supplied value {rupees(valuation.coveredValue)} across {valuation.covered}/{valuation.total} holdings. Total market value, gain/loss and market-weight concentration unavailable.</Alert>}
      <Typography variant="caption" color="text.secondary">Uses saved quantities and average prices; corporate actions, dividends, fees and trade history are not independently reconciled. Not a total-return or tax calculation.</Typography>
    </Stack>:<Alert severity="info">{market?'Current market price coverage is unavailable or historical.':'Market price coverage is unavailable in this account workspace.'} Recorded cost is not current value.</Alert>}
    <Typography variant="caption" color="text.secondary">Broker preview is separate and is not added to these totals. Sector exposure and return correlations require suitable sourced classifications and comparable history.</Typography>
  </Stack></Paper>;
}
