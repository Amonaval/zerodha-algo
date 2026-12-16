import { Alert, Box, LinearProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { allocation, rupees, summarizePortfolio } from './portfolioCostMath.js';

const percent = value => value===null?'—':value.toFixed(2)+'%';
export default function PortfolioSummary({holdings,watchlist,market,embedded=false}) {
  const summary=summarizePortfolio(holdings,watchlist);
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
        <Typography fontWeight={600}>Largest allocations (up to 10)</Typography>
        <TableContainer><Table size="small" aria-label="Acquisition cost allocation"><TableHead><TableRow><TableCell>Stock</TableCell><TableCell align="right">Recorded cost</TableCell><TableCell>Cost allocation</TableCell></TableRow></TableHead><TableBody>
          {summary.rows.slice(0,10).map(row=>{const weight=allocation(row.cost,summary.total);return <TableRow key={row.symbol}><TableCell>{row.symbol}</TableCell><TableCell align="right">{rupees(row.cost)}</TableCell><TableCell><Stack spacing={.5}><Typography variant="body2">{percent(weight)}</Typography><LinearProgress variant="determinate" value={weight} aria-label={row.symbol+' acquisition cost allocation'}/></Stack></TableCell></TableRow>;})}
        </TableBody></Table></TableContainer>
        <Typography variant="body2">{summary.untracked.length} of {summary.rows.length} holdings not on My Stocks. Use Track in the holdings table to follow them.</Typography>
      </>}
      {!summary.rows.length&&<Typography color="text.secondary">Add holdings to see your recorded cost and concentration.</Typography>}
    </>}
    <Alert severity="info">{market?'See Today for supplied close comparisons and coverage.':'Market price coverage is unavailable in this account workspace.'} This panel calculates acquisition cost only, not market-weight allocation or unrealised P&amp;L. Broker preview is separate and is not added to these totals.</Alert>
  </Stack></Paper>;
}
