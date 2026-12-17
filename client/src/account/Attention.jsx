import { useState } from 'react';
import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material';
import { buildAttention } from './attentionRules.js';
import { signedMoney,signedPct } from './marketPulseMath.js';

export default function Attention({pulse,compact=false,events}){
  const [expanded,setExpanded]=useState(false);
  const a=buildAttention(pulse);
  const recent=new Map();
  if(compact&&events&&!events.stale)for(const event of events.items){
    if(!recent.has(event.symbol)||recent.get(event.symbol).publishedDate<event.publishedDate)recent.set(event.symbol,event);
  }
  const limit=compact?3:5;
  return <Stack component="section" aria-label="What matters today" spacing={compact?1:1.5}>
    <Typography variant={compact?"h6":"h3"}>What matters today</Typography>
    {!pulse.available?<Typography color="text.secondary">No comparable market observations available for review.</Typography>:<>
      {!compact&&<Typography variant="body2" color="text.secondary">Price moves of at least 3% or volume at least twice the supplied prior 20-session average. Owned stocks come first, ordered by the observed impact on saved quantities when available. These are research cues, not explanations of cause.</Typography>}
      {a.items.length===0?(compact?<Typography variant="body2" color="text.secondary">{a.complete?'No large moves or unusual volume detected.':'No confirmed large moves or unusual volume in the available data.'} {!a.complete&&'Coverage is partial.'}</Typography>:<Alert severity={a.complete?'info':'warning'}>{a.complete?'No stock crossed these two observation thresholds.':'No threshold crossings confirmed; evaluation is incomplete.'}</Alert>):<>
        <Typography variant="body2">{a.items.length} stock{a.items.length===1?'':'s'} crossed at least one threshold.</Typography>
        {(expanded?a.items:a.items.slice(0,limit)).map(row=><Box key={row.symbol} sx={compact?{borderTop:1,borderColor:'divider',pt:1}:{border:1,borderColor:'divider',borderRadius:1,p:1.5}}><Stack spacing={.5}>
          <Stack direction="row" sx={{justifyContent:'space-between',flexWrap:'wrap',gap:1}}><Typography fontWeight={700}>{row.symbol}</Typography>{compact&&row.impact!==null&&<Typography variant="body2" sx={{ml:'auto',fontVariantNumeric:'tabular-nums'}}>{signedMoney(row.impact)}</Typography>}<Chip size="small" label={row.owned?'Owned':'Watchlist'} variant="outlined"/></Stack>
          {row.priceMove&&<Typography variant="body2">Close-to-close move: {signedPct(row.changePct)}.</Typography>}
          {!compact&&row.impact!==null&&<Typography variant="body2">Impact on current quantity: {signedMoney(row.impact)} at the supplied closes.</Typography>}
          {row.volumeMove&&<Typography variant="body2">Volume: {row.volumeRatio.toFixed(1)}× the previous 20-session average.</Typography>}
          {recent.has(row.symbol)&&<Typography variant="caption" color="primary.main">
            {recent.get(row.symbol).type==='results'?'Results date · '+recent.get(row.symbol).eventDate:'Filing published · '+recent.get(row.symbol).publishedDate}
          </Typography>}
          {!compact&&<Typography variant="caption"  color="text.secondary">{row.owned?'Held in your portfolio.':'Relevant to a stock you follow.'} Check the company’s disclosures for context; the cause is not established.</Typography>}
        </Stack></Box>)}
        {compact&&<Typography variant="caption" color="text.secondary">Check filings for context. Dates alone don’t explain price moves.</Typography>}
        {a.items.length>limit&&<Button aria-expanded={expanded} size="small" onClick={()=>setExpanded(!expanded)}>{expanded?'Show fewer':'Show all '+a.items.length+' observations'}</Button>}
      </>}
      {(!compact||!a.complete)&&<Typography variant="caption" color="text.secondary">Price comparison: {pulse.covered}/{pulse.total} · Volume baseline: {a.volumeCovered}/{pulse.total}. {a.complete?'Only these two rules were evaluated.':'Other stocks or rules remain unevaluated.'}</Typography>}
    </>}
  </Stack>;
}
