import { Link } from 'react-router';
import { useState } from 'react';
import { Alert, Box, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import {summarizeValuation,rupees,units,percentChange} from './portfolioCostMath.js';
import { buildToday } from './todayBriefModel.js';
import {buildPulse,signedPct,signedMoney} from './marketPulseMath.js';
import BriefReview from './BriefReview.jsx';
import BrokerValue from './BrokerValue';
import MarketPulse from './MarketPulse.jsx';
import Attention from './Attention.jsx';
import CompanyEvents from './CompanyEvents.jsx';

const filters=[['all','All stocks'],['owned','Holdings only'],['untracked','Not followed'],['watch','Watchlist only']];
const sourceText={manual:'Saved manual holding',csv:'Saved CSV holding',unknown:'Saved holding (source unknown)',broker:'Reviewed Zerodha',combined:'Manual and Zerodha',watchlist:'Saved watchlist'};
function matches(row,filter){
  return filter==='all'||(filter==='owned'&&row.owned)||(filter==='untracked'&&row.owned&&!row.tracked)||(filter==='watch'&&!row.owned);
}
export default function TodayBrief({holdings,watchlist,market,receivedAt,disabled,onTrack,embedded=false,effective=false,complete=true,brokerValuation=null}){
  const [filter,setFilter]=useState('all');
  const [expanded,setExpanded]=useState(false);
  const [showDetails,setShowDetails]=useState(false);
  const [quickSymbol,setQuickSymbol]=useState('');
  const brief=buildToday(holdings,watchlist,{effective,complete});
  const pulse=buildPulse(holdings,brief,market,{complete});
  const rows=brief.available?brief.rows.filter(row=>matches(row,filter)):[];
  const shown=expanded?rows:rows.slice(0,6);
  const briefKey=JSON.stringify([holdings,watchlist,market]);
  const loaded=Number.isFinite(receivedAt)?new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(receivedAt):null;
  if(embedded)return <Paper component="section" aria-labelledby="account-today-heading" variant="outlined" sx={{p:{xs:2,sm:3}}}><Stack spacing={2}>
    <Typography id="account-today-heading" variant="h4" component="h1">Today</Typography>
    <CompactOverview holdings={holdings} watchlist={watchlist} market={market} brief={brief} pulse={pulse} complete={complete} brokerValuation={brokerValuation}/>
    {brief.available&&brief.uniqueCount===0&&<Stack component="form" direction={{xs:'column',sm:'row'}} gap={1} onSubmit={e=>{e.preventDefault();if(/^[A-Z0-9&-]{1,20}$/.test(quickSymbol)&&!disabled)onTrack(quickSymbol);}}><TextField label="First NSE stock" size="small" value={quickSymbol} onChange={e=>setQuickSymbol(e.target.value.toUpperCase())}/><Button type="submit" variant="contained" disabled={disabled||!/^[A-Z0-9&-]{1,20}$/.test(quickSymbol)}>Track first stock</Button></Stack>}
    {brief.available&&brief.uniqueCount>0&&<><Attention pulse={pulse} compact/><Button onClick={()=>setShowDetails(v=>!v)}>{showDetails?'Hide stock review list':'Show stock review list'}</Button>{showDetails&&<Box component="ul" aria-label="Personal stock review list" sx={{listStyle:'none',p:0}}>{brief.rows.map(row=><Box component="li" key={row.symbol} sx={{display:'flex',justifyContent:'space-between',py:1}}><Typography>{row.symbol}</Typography>{row.owned&&!row.tracked&&!row.symbol.includes(':')&&<Button disabled={disabled||brief.watchCapacity===0} aria-label={'Track '+row.symbol+' from Today'} onClick={()=>onTrack(row.symbol)}>Track stock</Button>}</Box>)}</Box>}</>}
    <Box component="details"><Typography component="summary" sx={{cursor:'pointer'}}>Data coverage and review details</Typography><MarketPulse pulse={pulse} market={market}/>{brief.available&&brief.uniqueCount>0&&<><CompanyEvents market={market} brief={brief}/><BriefReview key={briefKey} pulse={pulse} market={market}/></>}{loaded&&<Typography variant="caption">Workspace loaded on this device: {loaded} IST. Not a market-data timestamp.</Typography>}</Box>
  </Stack></Paper>;
  return <Paper component="section" aria-labelledby="account-today-heading" variant="outlined" sx={{p:{xs:2,sm:3}}}>
    <Stack spacing={2}>
      <Stack direction="row" sx={{justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:1}}>
        <Typography id="account-today-heading" variant={embedded?'h4':'h2'} component={embedded?'h1':'h2'}>Today</Typography>
        <Chip size="small" label="Daily review" variant="outlined"/>
      </Stack>
      <Typography color="text.secondary">Your personal research briefing from the stocks you own and follow.</Typography>
      {loaded&&<Typography variant="caption" color="text.secondary">Workspace loaded on this device: {loaded} IST. Not a market-data timestamp.</Typography>}
      <MarketPulse pulse={pulse} market={market}/>
      {brief.available&&brief.uniqueCount>0&&<>
        <Attention pulse={pulse}/>
        <CompanyEvents market={market} brief={brief}/>
        <BriefReview key={briefKey} pulse={pulse} market={market}/>
      </>}
      {!brief.available?<Alert severity="warning">Saved records need review before your briefing can be calculated.</Alert>:<>
        <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(3,minmax(0,1fr))'},gap:2}}>
          <Box><Typography variant="body2" color="text.secondary">Unique stocks in your universe</Typography><Typography variant="h3">{brief.uniqueCount}</Typography><Typography variant="caption">{brief.holdingCount} owned · {brief.watchOnlyCount} watchlist only</Typography></Box>
          <Box><Typography variant="body2" color="text.secondary">Owned stocks followed</Typography><Typography variant="h3">{brief.trackedHoldingCount} / {brief.holdingCount}</Typography><Typography variant="caption">{brief.untrackedCount} owned stocks not followed</Typography></Box>
          <Box><Typography variant="body2" color="text.secondary">Market observation coverage</Typography><Typography variant="h3">{pulse.covered} / {brief.uniqueCount}</Typography><Typography variant="caption">Comparable close pairs</Typography></Box>
        </Box>
        {brief.uniqueCount===0?<Stack spacing={1}>
          <Typography fontWeight={600}>Start your personal briefing</Typography>
          <Typography variant="body2">Add one stock to follow or import your holdings. Your review list will appear here after saving.</Typography>
          <Stack component="form" direction={{xs:'column',sm:'row'}} sx={{gap:1}} onSubmit={e=>{e.preventDefault();if(/^[A-Z0-9&-]{1,20}$/.test(quickSymbol)&&!disabled)onTrack(quickSymbol);}}><TextField label="First NSE stock" size="small" value={quickSymbol} disabled={disabled} onChange={e=>setQuickSymbol(e.target.value.toUpperCase())} slotProps={{htmlInput:{maxLength:20}}}/><Button type="submit" variant="contained" disabled={disabled||!/^[A-Z0-9&-]{1,20}$/.test(quickSymbol)}>Track first stock</Button></Stack>
          <Stack direction="row" sx={{flexWrap:'wrap',gap:1}}><Button {...(embedded?{component:Link,to:'/portfolio'}:{component:'a',href:'#account-holdings'})} variant="outlined">Go to holdings</Button>{!embedded&&<Button component="a" href="#account-csv">Go to CSV import</Button>}<Button {...(embedded?{component:Link,to:'/my-stocks'}:{component:'a',href:'#account-watchlist'})}>Go to My Stocks</Button></Stack>
        </Stack>:<>
          <Button variant="outlined" aria-expanded={showDetails} sx={{alignSelf:'flex-start'}} onClick={()=>setShowDetails(!showDetails)}>{showDetails?'Hide stock review list':'Show stock review list'}</Button>
          {showDetails&&<>
          <Typography fontWeight={600}>Your review list</Typography>
          <Typography variant="body2" color="text.secondary">Owned stocks are ordered by recorded acquisition cost, then watchlist-only stocks alphabetically. This is a portfolio-based review order, not a market ranking.</Typography>
          <Stack direction="row" sx={{flexWrap:'wrap',gap:1}}>{filters.map(([key,label])=><Button key={key} size="small" aria-pressed={filter===key} variant={filter===key?'contained':'outlined'} onClick={()=>{setFilter(key);setExpanded(false);}}>{label}</Button>)}</Stack>
          <Box component="ul" aria-label="Personal stock review list" sx={{listStyle:'none',p:0,m:0}}>
            {shown.map(row=><Box component="li" key={row.symbol} sx={{py:1.5,borderBottom:1,borderColor:'divider'}}>
              <Stack direction={{xs:'column',sm:'row'}} sx={{alignItems:{xs:'flex-start',sm:'center'},gap:1,justifyContent:'space-between'}}>
                <Stack spacing={.5} sx={{minWidth:0}}>
                  <Stack direction="row" sx={{gap:1,flexWrap:'wrap',alignItems:'center'}}><Typography fontWeight={700}>{row.symbol}</Typography><Chip size="small" variant="outlined" label={row.owned?(row.tracked?'Owned and followed':'Owned only'):'Watchlist only'}/></Stack>
                  <Typography variant="body2">{row.owned?(row.weight===null?'Acquisition weight unavailable':row.weight.toFixed(2)+'% of recorded acquisition cost'):'Followed for research; no saved holding'}</Typography>
                  <Typography variant="caption" color="text.secondary">{sourceText[row.source]} · {pulse.rows.some(x=>x.symbol===row.symbol)?signedPct(pulse.rows.find(x=>x.symbol===row.symbol).changePct)+' at supplied close':'Comparable market data unavailable'}</Typography>
                </Stack>
                {row.owned&&!row.tracked&&!row.symbol.includes(':')&&<Button size="small" disabled={disabled||brief.watchCapacity===0} aria-label={'Track '+row.symbol+' from Today'} onClick={()=>onTrack(row.symbol)}>Track stock</Button>}
              </Stack>
            </Box>)}
          </Box>
          {!rows.length&&<Typography color="text.secondary" variant="body2">No stocks in this view.</Typography>}
          {rows.length>6&&<Button sx={{alignSelf:'flex-start'}} onClick={()=>setExpanded(!expanded)}>{expanded?'Show first 6':'Show all '+rows.length+' stocks'}</Button>}
          {brief.watchCapacity===0&&<Typography variant="body2" color="text.secondary">My Stocks is full (25/25). Remove a followed stock before tracking another.</Typography>}
          </>}
          <Stack direction="row" sx={{gap:1,flexWrap:'wrap'}}><Button {...(embedded?{component:Link,to:'/portfolio'}:{component:'a',href:'#account-holdings'})}>Manage holdings</Button><Button {...(embedded?{component:Link,to:'/my-stocks'}:{component:'a',href:'#account-watchlist'})}>Manage My Stocks</Button></Stack>
        </>}
      </>}
    </Stack>
  </Paper>;
}

function CompactOverview({holdings,watchlist,market,brief,pulse,complete,brokerValuation}){
  if(!brief.available)return <Alert severity="warning">Saved records need review.</Alert>;
  const valuation=summarizeValuation(holdings,watchlist,market);
  const snapshots=market?.indexSnapshots||[];
  const indexes=snapshots.length?snapshots:(market?.indices||[]).map(row=>({symbol:row.symbol,price:Number(row.close),change:pulse.indices.find(x=>x.symbol===row.symbol)?.changePct}));
  const names={NIFTY50:'Nifty 50',NIFTYBANK:'Bank Nifty',INDIAVIX:'India VIX',NIFTYMIDCAP100:'Nifty Midcap 100',NIFTYSMALLCAP100:'Nifty Smallcap 100'};
  return <>
    {market?<Typography color="text.secondary" variant="body2">{market.synthetic?'Synthetic demo · '+market.source:'Daily stock closes'} · {market.session}{market.stale?' · Historical':''}</Typography>:<Alert severity="info">Market data unavailable. Your saved investments are unchanged.</Alert>}
    <Box><Typography variant="h6">My portfolio</Typography>{holdings.length===0&&complete?<Typography color="text.secondary">No holdings added yet.</Typography>:complete&&valuation.value!==null?<><Typography variant="h4">{rupees(valuation.value)}</Typography><Typography color="text.secondary">Value at supplied close · {market.session}</Typography></>:<Typography color="text.secondary">{valuation.covered}/{valuation.total} represented holdings priced. {valuation.coveredValue!==null?`Known value ${rupees(valuation.coveredValue)}. `:''}Total unavailable.</Typography>}
    {pulse.change!==null?<Typography color={pulse.change>=0n?'success.main':'error.main'}>{signedMoney(pulse.change)} ({signedPct(pulse.returnPct)}) comparable close movement</Typography>:pulse.observedChange!==null?<Typography color={pulse.observedChange>=0n?'success.main':'error.main'}>{signedMoney(pulse.observedChange)} ({signedPct(pulse.observedPct)}) observed, unadjusted close movement</Typography>:holdings.length>0&&<Typography variant="caption" color="text.secondary">Daily portfolio movement unavailable or incomplete.</Typography>}
    <BrokerValue valuation={brokerValuation}/>
    <Button component={Link} to="/portfolio">View portfolio</Button></Box>
    {indexes.length>0&&<Box sx={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(120px,1fr))',gap:1}}>{indexes.map(row=><Paper variant="outlined" key={row.symbol} sx={{p:1.5}}><Typography color="text.secondary">{names[row.symbol]||row.symbol}</Typography><Typography variant="h5">{row.price.toLocaleString('en-IN',{maximumFractionDigits:2})}</Typography><Typography color={row.change>0?'success.main':row.change<0?'error.main':'text.secondary'}>{Number.isFinite(row.change)?signedPct(row.change):'—'}</Typography>{row.asOf&&<Typography variant="caption">{new Date(row.asOf).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</Typography>}</Paper>)}</Box>}
    <Box><Typography variant="h6">My Stocks · {brief.uniqueCount}</Typography>{brief.rows.slice(0,6).map(({symbol,owned})=>{
      const row=market?.stocks.find(item=>(item.exchange==='BSE'?'BSE:'+item.symbol:item.symbol)===symbol);
      const previous=units(row?.comparable===true?row.previousClose:row?.observedPreviousClose),close=units(row?.close);
      const change=!market?.stale&&previous!==null&&close!==null?percentChange(close-previous,previous):null;
      return <Box key={symbol} sx={{display:'flex',justifyContent:'space-between',alignItems:'center',py:1,borderBottom:1,borderColor:'divider'}}><Typography fontWeight={600}>{symbol} · {owned?'Owned':'Watchlist'}</Typography><Box sx={{textAlign:'right'}}><Typography>{close===null?'—':rupees(close*10000n)}</Typography>{change!==null&&<Typography variant="body2" color={change>=0?'success.main':'error.main'}>{signedPct(change)} observed</Typography>}</Box></Box>;
    })}<Button component={Link} to="/my-stocks">View all {brief.uniqueCount} research stocks</Button>{!market?.synthetic&&<Typography variant="body2" color="text.secondary">Observed price moves are unadjusted and can include corporate actions.</Typography>}</Box>
  </>;
}
