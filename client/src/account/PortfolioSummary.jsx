import { useState } from 'react';
import { Alert, Box, Button, LinearProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { allocation, rupees, summarizePortfolio, summarizeValuation } from './portfolioCostMath.js';
import { buildPulse,signedMoney,pct,signedPct } from './marketPulseMath.js';
import {buildToday} from './todayBriefModel.js';

const percent = value => value===null?'—':value.toFixed(2)+'%';
export default function PortfolioSummary({holdings,watchlist,market,embedded=false,complete=true,sourceLabel='Saved workspace'}) {
  const summary=summarizePortfolio(holdings,watchlist);
  const valuation=summarizeValuation(holdings,watchlist,market);
  const pulse=buildPulse(holdings,buildToday(holdings,watchlist,{effective:true,complete}),market,{complete});
  const [showAllocations,setShowAllocations]=useState(!embedded);
  const coveredProfit=valuation.coveredValue===null?null:valuation.coveredValue-valuation.coveredCost;
  return <Paper variant="outlined" sx={{p:{xs:2,sm:3}}}><Stack spacing={2}>
    <Typography component="h2" sx={{fontSize:21,fontWeight:700}}>{embedded?'Investment overview':'Portfolio intelligence'}</Typography>
    <Typography color="text.secondary">{sourceLabel} · Allocation by acquisition cost.</Typography>
    {!summary.available?<Alert severity="warning">Saved holding values need review before totals can be calculated.</Alert>:<>
      <Box sx={{display:'grid',gridTemplateColumns:{xs:'repeat(2,minmax(0,1fr))',sm:'repeat(3,minmax(0,1fr))'},gap:2}}>
        <Box sx={{gridColumn:{xs:'1 / -1',sm:'auto'}}}><Typography color="text.secondary" variant="body2">{complete?'Recorded invested cost':'Known invested cost (partial)'}</Typography><Typography sx={{fontSize:{xs:24,md:30},fontWeight:750,fontVariantNumeric:'tabular-nums',overflowWrap:'anywhere'}}>{rupees(summary.total)}</Typography></Box>
        <Box><Typography color="text.secondary" variant="body2">Largest holding by cost</Typography><Typography sx={{fontSize:{xs:24,md:30},fontWeight:750,fontVariantNumeric:'tabular-nums'}}>{percent(complete?summary.largestWeight:null)}</Typography></Box>
        <Box><Typography color="text.secondary" variant="body2">Top five by cost</Typography><Typography sx={{fontSize:{xs:24,md:30},fontWeight:750,fontVariantNumeric:'tabular-nums'}}>{percent(complete?summary.topFiveWeight:null)}</Typography></Box>
      </Box>
      {summary.rows.length>0&&<>
        <Typography variant="body2">{summary.rows.length} represented holding{summary.rows.length===1?'':'s'}.</Typography>
        {complete&&embedded&&<Button size="small" aria-expanded={showAllocations} sx={{alignSelf:'flex-start'}} onClick={()=>setShowAllocations(!showAllocations)}>{showAllocations?'Hide cost allocations':'Show cost allocations'}</Button>}
        {complete&&showAllocations&&<>
        <Typography fontWeight={600}>Largest allocations (up to 10)</Typography>
        <TableContainer><Table size="small" aria-label="Acquisition cost allocation"><TableHead><TableRow><TableCell>Stock</TableCell><TableCell align="right">Recorded cost</TableCell><TableCell>Cost allocation</TableCell></TableRow></TableHead><TableBody>
          {summary.rows.slice(0,10).map(row=>{const weight=allocation(row.cost,summary.total);return <TableRow key={(row.exchange??'NSE')+':'+row.symbol}><TableCell>{row.exchange==='BSE'?'BSE:'+row.symbol:row.symbol}</TableCell><TableCell align="right">{rupees(row.cost)}</TableCell><TableCell><Stack spacing={.5}><Typography variant="body2">{percent(weight)}</Typography><LinearProgress variant="determinate" value={weight} aria-label={row.symbol+' acquisition cost allocation'}/></Stack></TableCell></TableRow>;})}
        </TableBody></Table></TableContainer>
        </>}
        <Typography variant="body2">{summary.untracked.length} of {summary.rows.length} holdings not explicitly followed. Ownership and follow membership are separate.</Typography>
      </>}
      {!summary.rows.length&&<Typography color="text.secondary">Add holdings to see your recorded cost and concentration.</Typography>}
    </>}
    {valuation.available?<Stack spacing={1}>
      <Typography sx={{fontSize:{xs:24,md:30},fontWeight:750,fontVariantNumeric:'tabular-nums'}}>Value at supplied close</Typography>
      <Typography variant="caption" color="text.secondary">{market.synthetic?'Synthetic demo · ':''}{market.source} · {market.session} · {valuation.covered}/{valuation.total} holdings priced</Typography>
      {complete&&valuation.value!==null?<Box sx={{display:'grid',gridTemplateColumns:{xs:'repeat(2,minmax(0,1fr))',sm:'repeat(3,minmax(0,1fr))'},gap:2}}>
        <Box sx={{gridColumn:{xs:'1 / -1',sm:'auto'}}}><Typography variant="body2" color="text.secondary">Market value</Typography><Typography sx={{overflowWrap:'anywhere',fontSize:{xs:20,md:28},fontWeight:700,fontVariantNumeric:'tabular-nums'}}>{rupees(valuation.value)}</Typography></Box>
        <Box><Typography variant="body2" color="text.secondary">Gain/loss against acquisition cost</Typography><Typography sx={{overflowWrap:'anywhere',fontSize:{xs:20,md:28},fontWeight:700,fontVariantNumeric:'tabular-nums'}}>{signedMoney(valuation.profit)}</Typography><Typography variant="caption">{signedPct(pct(valuation.profit,valuation.coveredCost))}</Typography></Box>
        <Box><Typography variant="body2" color="text.secondary">Largest market-value weight</Typography><Typography sx={{overflowWrap:'anywhere',fontSize:{xs:20,md:28},fontWeight:700,fontVariantNumeric:'tabular-nums'}}>{percent(valuation.largestWeight)}</Typography></Box>
      </Box>:<><Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(2,minmax(0,1fr))'},gap:2}}>
        <Box><Typography variant="body2" color="text.secondary">Priced investments</Typography><Typography sx={{overflowWrap:'anywhere',fontSize:{xs:20,md:28},fontWeight:700,fontVariantNumeric:'tabular-nums'}}>{rupees(valuation.coveredValue)}</Typography></Box>
        <Box><Typography variant="body2" color="text.secondary">Gain/loss · covered holdings</Typography><Typography sx={{overflowWrap:'anywhere',fontSize:{xs:20,md:28},fontWeight:700,fontVariantNumeric:'tabular-nums',color:coveredProfit>=0n?'success.main':'error.main'}}>{signedMoney(coveredProfit)}</Typography><Typography variant="caption">{signedPct(pct(coveredProfit,valuation.coveredCost))}</Typography></Box>
      </Box><Typography variant="body2" color="text.secondary">Partial coverage only: {valuation.covered}/{valuation.total} holdings. Complete market value, gain/loss and market-weight concentration unavailable.</Typography></>}
      {pulse.change!==null?<Typography variant="body2">Daily comparable close movement: {signedMoney(pulse.change)} ({signedPct(pulse.returnPct)})</Typography>:pulse.observedChange!==null?<Typography variant="body2">Daily observed close movement, unadjusted: {signedMoney(pulse.observedChange)} ({signedPct(pulse.observedPct)})</Typography>:pulse.coveredObservedChange!==null?<Typography variant="body2">Daily movement · covered holdings: {signedMoney(pulse.coveredObservedChange)} ({signedPct(pulse.coveredObservedPct)}) · {pulse.observedOwnedCovered}/{holdings.length} · {pulse.ownedCovered===pulse.observedOwnedCovered?'comparable closes':'includes unadjusted moves'}</Typography>:<Typography variant="body2" color="text.secondary">Daily portfolio movement unavailable.</Typography>}
      <Typography variant="caption" color="text.secondary">Gains are unrealised against acquisition cost. Realised profit and personal returns require reconciled trades, corporate actions, fees, dated valuations and cash flows.</Typography>
    </Stack>:<Alert severity="info">{market?'Current market price coverage is unavailable or historical.':'Market price coverage is unavailable in this account workspace.'} Recorded cost is not current value.</Alert>}
    <Typography variant="caption" color="text.secondary">Only the selected investment source is represented. Sector exposure and return correlations require suitable sourced classifications and comparable history.</Typography>
  </Stack></Paper>;
}
