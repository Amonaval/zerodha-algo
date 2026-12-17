import { Alert, Box, Stack, Typography } from '@mui/material';
import { signedMoney,signedPct } from './marketPulseMath.js';
import { rupees } from './portfolioCostMath.js';
const names={NIFTY50:'Nifty 50',NIFTYMIDCAP100:'Nifty Midcap 100',NIFTYSMALLCAP100:'Nifty Smallcap 100'};
const tone=value=>value>0?'success.main':value<0?'error.main':'text.primary';
export default function MarketPulse({pulse,market,compact=false}){
  if(!market)return <Alert severity="info">Market observations are unavailable. No close comparisons or price/volume observations have been evaluated. Your saved holdings and research list remain available. An approved market-data source is needed for market comparisons.</Alert>;
  if(!pulse.available)return <Alert severity="warning">Market comparison unavailable or historical. {market.source} · {market.freshness} · Last supplied close: {market.session}. Expected {market.expectedSession}. No daily movement inferred.</Alert>;
  const movers=[...pulse.rows].sort((a,b)=>Math.abs(b.changePct)-Math.abs(a.changePct)||a.symbol.localeCompare(b.symbol)).slice(0,3);
  const positive=pulse.contributions.find(row=>row.change>0n);
  const negative=[...pulse.contributions].reverse().find(row=>row.change<0n);
  return <Stack spacing={1.5} component="section" aria-label="Daily market and portfolio pulse">
    <Typography fontWeight={700}>{compact?'Which prices were compared?':'Market pulse'}</Typography>
    <Typography variant="caption" color="text.secondary">{market.synthetic?'Synthetic demo · ':''}{market.source} · Close {market.session} vs {market.previousSession} · {market.freshness} · {market.calendar}{market.cutoffIST&&` · Daily cutoff ${market.cutoffIST} IST`}
      {market.observedAt&&` · Earliest observation ${new Date(market.observedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST`}</Typography>
    <Typography variant="caption" color="text.secondary">
      {pulse.covered}/{pulse.total} research stocks comparable. Missing closes, gaps or unverified corporate actions can prevent comparison.
      {market.coverage&&` Shared feed covers ${market.coverage.covered}/${market.coverage.total} stocks, with ${market.coverage.histories} return histories.`}
    </Typography>
    {!compact&&<>
    <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(3,minmax(0,1fr))'},gap:1}}>
      {Object.entries(names).map(([key,name])=>{const row=pulse.indices.find(x=>x.symbol===key);return <Box key={key} sx={{border:1,borderColor:'divider',borderRadius:1,p:1.5}}><Typography variant="caption">{name}</Typography><Typography fontWeight={700} color={tone(row?.changePct)}>{row?signedPct(row.changePct):'Unavailable'}</Typography></Box>;})}
    </Box>
    <Box sx={{border:1,borderColor:'divider',borderRadius:1,p:2}}>
      <Typography fontWeight={600}>Your represented holdings at the supplied close</Typography>
      {pulse.value!==null?<><Typography variant="h3" sx={{overflowWrap:'anywhere'}}>{rupees(pulse.value)}</Typography><Typography fontWeight={600} color={tone(pulse.returnPct)}>{signedMoney(pulse.change)} ({signedPct(pulse.returnPct)}) close-to-close</Typography></>:<Typography color="text.secondary">Portfolio movement unavailable — {pulse.ownedCovered}/{pulse.ownedTotal} holdings comparable.</Typography>}
      {(positive||negative)&&<Stack spacing={.5} sx={{mt:1}}><Typography fontWeight={600} variant="body2">Largest impact among comparable holdings</Typography>{[positive,negative].filter(Boolean).map(row=><Stack direction="row" key={row.symbol} sx={{justifyContent:'space-between',gap:1}}><Typography variant="body2">{row.symbol}</Typography><Typography variant="body2" color={tone(row.change)}>{signedMoney(row.change)}</Typography></Stack>)}</Stack>}
      {pulse.benchmarkGap!==null&&pulse.benchmarkGap!==undefined&&<Typography variant="body2">Compared with Nifty 50 over the same supplied close pair: {pulse.benchmarkGap>=0?'+':''}{pulse.benchmarkGap.toFixed(2)} percentage points.</Typography>}
      <Typography variant="caption" color="text.secondary">Current represented quantities held constant at both closes; not actual account returns, trade history, dividend-adjusted benchmark performance or live P&amp;L.</Typography>
    </Box>
    {movers.length>0&&<Stack spacing={.5}><Typography fontWeight={600}>Largest observed moves</Typography>{movers.map(row=><Stack key={row.symbol} direction="row" sx={{justifyContent:'space-between'}}><Typography variant="body2">{row.symbol} · {row.owned?'Owned':'Watchlist'}</Typography><Typography variant="body2" color={tone(row.changePct)}>{signedPct(row.changePct)}</Typography></Stack>)}</Stack>}
    </>}
  </Stack>;
}
