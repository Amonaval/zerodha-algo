import { Link } from 'react-router';
import { useState } from 'react';
import { Alert, Box, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import { buildToday } from './todayBriefModel.js';
import {buildPulse,signedPct} from './marketPulseMath.js';
import BriefReview from './BriefReview.jsx';
import MarketPulse from './MarketPulse.jsx';
import Attention from './Attention.jsx';
import CompanyEvents from './CompanyEvents.jsx';

const filters=[['all','All stocks'],['owned','Holdings only'],['untracked','Not followed'],['watch','Watchlist only']];
const sourceText={manual:'Saved manual holding',csv:'Saved CSV holding',unknown:'Saved holding (source unknown)',watchlist:'Saved watchlist'};
function matches(row,filter){
  return filter==='all'||(filter==='owned'&&row.owned)||(filter==='untracked'&&row.owned&&!row.tracked)||(filter==='watch'&&!row.owned);
}
export default function TodayBrief({holdings,watchlist,market,receivedAt,disabled,onTrack,embedded=false}){
  const [filter,setFilter]=useState('all');
  const [expanded,setExpanded]=useState(false);
  const [showDetails,setShowDetails]=useState(false);
  const [quickSymbol,setQuickSymbol]=useState('');
  const brief=buildToday(holdings,watchlist);
  const pulse=buildPulse(holdings,brief,market);
  const rows=brief.available?brief.rows.filter(row=>matches(row,filter)):[];
  const shown=expanded?rows:rows.slice(0,6);
  const briefKey=JSON.stringify([holdings,watchlist,market]);
  const loaded=Number.isFinite(receivedAt)?new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(receivedAt):null;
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
                  <Typography variant="body2">{row.owned?row.weight.toFixed(2)+'% of recorded acquisition cost':'Followed for research; no saved holding'}</Typography>
                  <Typography variant="caption" color="text.secondary">{sourceText[row.source]} · {pulse.rows.some(x=>x.symbol===row.symbol)?signedPct(pulse.rows.find(x=>x.symbol===row.symbol).changePct)+' at supplied close':'Comparable market data unavailable'}</Typography>
                </Stack>
                {row.owned&&!row.tracked&&<Button size="small" disabled={disabled||brief.watchCapacity===0} aria-label={'Track '+row.symbol+' from Today'} onClick={()=>onTrack(row.symbol)}>Track stock</Button>}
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
