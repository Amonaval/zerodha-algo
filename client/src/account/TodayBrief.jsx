import { Link } from 'react-router';
import { useState } from 'react';
import { Alert, Box, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import {summarizePortfolio,summarizeValuation,rupees,units,percentChange,instrumentKey} from './portfolioCostMath.js';
import { buildToday } from './todayBriefModel.js';
import {buildPulse,signedPct,signedMoney} from './marketPulseMath.js';
import BriefReview from './BriefReview.jsx';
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
  if(embedded)return <Box component="section" aria-labelledby="account-today-heading"><Stack spacing={2.5}>
    <Box><Typography id="account-today-heading" component="h1" sx={{fontSize:{xs:26,md:32},fontWeight:750,lineHeight:1.2}}>Today</Typography>
    <Typography variant="body2" color="text.secondary" sx={{mt:.5}}>{market?.session?(market.synthetic?'Synthetic demo · '+market.source+' · ':'Market close · ')+market.session:'Your investment briefing'}</Typography></Box>
    <CompactOverview holdings={holdings} watchlist={watchlist} market={market} brief={brief} pulse={pulse} complete={complete} brokerValuation={brokerValuation}/>
    {brief.available&&brief.uniqueCount===0&&<Stack component="form" direction={{xs:'column',sm:'row'}} gap={1} onSubmit={e=>{e.preventDefault();if(/^[A-Z0-9&-]{1,20}$/.test(quickSymbol)&&!disabled)onTrack(quickSymbol);}}><TextField label="First NSE stock" size="small" value={quickSymbol} onChange={e=>setQuickSymbol(e.target.value.toUpperCase())}/><Button type="submit" variant="contained" disabled={disabled||!/^[A-Z0-9&-]{1,20}$/.test(quickSymbol)}>Track first stock</Button></Stack>}
    <Paper variant="outlined" sx={{p:2,borderRadius:2}}><Box component="details"><Typography component="summary" sx={{cursor:'pointer',fontWeight:600}}>Data coverage and review details</Typography><MarketPulse pulse={pulse} market={market}/>{brief.available&&brief.uniqueCount>0&&<><CompanyEvents market={market} brief={brief}/><BriefReview key={briefKey} pulse={pulse} market={market}/><Button size="small" onClick={()=>setShowDetails(v=>!v)}>{showDetails?'Hide stock review list':'Show stock review list'}</Button>{showDetails&&<Box component="ul" aria-label="Personal stock review list" sx={{listStyle:'none',p:0}}>{brief.rows.map(row=><Box component="li" key={row.symbol} sx={{display:'flex',justifyContent:'space-between',py:1}}><Typography>{row.symbol}</Typography>{row.owned&&!row.tracked&&!row.symbol.includes(':')&&<Button disabled={disabled||brief.watchCapacity===0} aria-label={'Track '+row.symbol+' from Today'} onClick={()=>onTrack(row.symbol)}>Add to Watchlist</Button>}</Box>)}</Box>}</>}{loaded&&<Typography variant="caption">Workspace loaded: {loaded} IST.</Typography>}</Box></Paper>
  </Stack></Box>;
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
          {brief.watchCapacity===0&&<Typography variant="body2" color="text.secondary">Watchlist is full (25/25). Remove a followed stock before tracking another.</Typography>}
          </>}
          <Stack direction="row" sx={{gap:1,flexWrap:'wrap'}}><Button {...(embedded?{component:Link,to:'/portfolio'}:{component:'a',href:'#account-holdings'})}>Manage holdings</Button><Button {...(embedded?{component:Link,to:'/watchlist'}:{component:'a',href:'#account-watchlist'})}>Manage Watchlist</Button></Stack>
        </>}
      </>}
    </Stack>
  </Paper>;
}

const panel={p:{xs:2,md:2.5},borderRadius:2,minWidth:0};
const metricNumber={fontSize:{xs:24,md:30},fontWeight:750,fontVariantNumeric:'tabular-nums',lineHeight:1.25,overflowWrap:'anywhere'};
function Metric({label,value,detail,color='text.primary'}){
  return <Paper variant="outlined" sx={panel}><Typography variant="body2" color="text.secondary" fontWeight={600}>{label}</Typography>
    <Typography sx={{...metricNumber,color,mt:1}}>{value}</Typography>
    <Typography variant="body2" color="text.secondary" sx={{mt:.75}}>{detail}</Typography></Paper>;
}
function CompactOverview({holdings,watchlist,market,brief,pulse,complete,brokerValuation}){
  if(!brief.available)return <Alert severity="warning">Saved records need review.</Alert>;
  const cost=summarizePortfolio(holdings,watchlist),valuation=summarizeValuation(holdings,watchlist,market);
  const full=complete&&valuation.value!==null;
  const knownValue=full?valuation.value:valuation.coveredValue;
  const change=pulse.change??pulse.observedChange;
  const changePct=pulse.change!==null?pulse.returnPct:pulse.observedPct;
  const snapshots=market?.indexSnapshots||[];
  const indexes=snapshots.length?snapshots:(market?.indices||[]).map(row=>({symbol:row.symbol,price:Number(row.close),change:pulse.indices.find(x=>x.symbol===row.symbol)?.changePct}));
  const names={NIFTY50:'Nifty 50',NIFTYBANK:'Bank Nifty',INDIAVIX:'India VIX',NIFTYMIDCAP100:'Nifty Midcap 100',NIFTYSMALLCAP100:'Nifty Smallcap 100'};
  const observations=new Map((market?.stocks??[]).map(row=>[instrumentKey(row),row]));
  const movers=holdings.flatMap(holding=>{
    const row=observations.get(instrumentKey(holding)),close=units(row?.close),q=units(holding.quantity);
    const previous=units(row?.comparable===true?row.previousClose:row?.observedPreviousClose);
    if(market?.stale!==false||q===null||close===null||previous===null)return [];
    return [{key:instrumentKey(holding),symbol:holding.symbol,exchange:holding.exchange,change:percentChange(close-previous,previous),impact:q*(close-previous)}];
  }).sort((a,b)=>{const x=a.impact<0n?-a.impact:a.impact,y=b.impact<0n?-b.impact:b.impact;return x===y?a.symbol.localeCompare(b.symbol):x>y?-1:1;});
  return <>
    <Stack direction="row" alignItems="center" justifyContent="space-between"><Typography component="h2" sx={{fontSize:19,fontWeight:700}}>My portfolio</Typography><Button component={Link} to="/portfolio" size="small">View portfolio</Button></Stack>
    <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(2,minmax(0,1fr))',xl:'repeat(4,minmax(0,1fr))'},gap:1.5}}>
      <Metric label={complete?'Invested amount':'Known invested amount'} value={cost.available&&holdings.length?rupees(cost.total):'—'} detail={brief.holdingCount+' represented investments'}/>
      <Metric label={full?'Portfolio value':'Priced investments'} value={knownValue===null?'—':rupees(knownValue)} detail={valuation.covered+'/'+valuation.total+' holdings at dated closes'+(full?'':' · Partial coverage')}/>
      <Metric label="Unrealised gain / loss" value={full?signedMoney(valuation.profit):'—'} detail={full?'Against recorded acquisition cost':'Full closing-price coverage required'} color={full?(valuation.profit>=0n?'success.main':'error.main'):'text.primary'}/>
      <Metric label="Day movement" value={change===null?'—':signedMoney(change)} detail={change===null?pulse.observedOwnedCovered+'/'+holdings.length+' holdings have close pairs':signedPct(changePct)+(pulse.change===null?' · Unadjusted closes':' · Comparable closes')} color={change===null?'text.primary':change>=0n?'success.main':'error.main'}/>
    </Box>
    {brokerValuation?.value!==null&&brokerValuation&&<Paper variant="outlined" sx={panel}>
      <Stack direction={{xs:'column',sm:'row'}} gap={1.5} justifyContent="space-between" alignItems={{sm:'center'}}>
        <Box><Typography variant="body2" fontWeight={600}>Zerodha reported value{brokerValuation.complete?'':' · Partial'}</Typography><Typography sx={{...metricNumber,fontSize:{xs:24,md:28}}}>{rupees(brokerValuation.value)}</Typography></Box>
        <Box><Typography variant="body2" color="text.secondary">{brokerValuation.covered}/{brokerValuation.total} broker rows · last reported prices</Typography>{brokerValuation.profit!==null&&<Typography fontWeight={650} color={brokerValuation.profit>=0n?'success.main':'error.main'}>{signedMoney(brokerValuation.profit)} unrealised</Typography>}<Typography variant="caption" color="text.secondary">Undated marks; separate from closing-price totals.</Typography></Box>
      </Stack></Paper>}
    <Box><Typography component="h2" sx={{fontSize:19,fontWeight:700,mb:1}}>Market overview</Typography>
      {indexes.length>0?<Box sx={{display:'grid',gridTemplateColumns:{xs:'repeat(2,minmax(0,1fr))',md:'repeat(auto-fit,minmax(155px,1fr))'},gap:1.5}}>{indexes.map(row=><Paper variant="outlined" key={row.symbol} sx={{...panel,p:1.75}}><Typography variant="body2" fontWeight={600} color="text.secondary">{names[row.symbol]||row.symbol}</Typography><Typography sx={{fontSize:22,fontWeight:700,mt:.5,fontVariantNumeric:'tabular-nums'}}>{Number.isFinite(row.price)?row.price.toLocaleString('en-IN',{maximumFractionDigits:2}):'—'}</Typography><Typography fontWeight={650} color={row.change>0?'success.main':row.change<0?'error.main':'text.secondary'}>{Number.isFinite(row.change)?signedPct(row.change):'—'}</Typography>{row.asOf&&<Typography variant="caption" color="text.secondary">{new Date(row.asOf).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</Typography>}</Paper>)}</Box>:<Typography color="text.secondary">Index data unavailable.</Typography>}
    </Box>
    <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',md:'minmax(0,1.15fr) minmax(0,1fr)'},gap:2,alignItems:'start'}}>
      <Paper variant="outlined" sx={panel}><Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}><Typography component="h2" sx={{fontSize:18,fontWeight:700}}>Top portfolio movers</Typography><Button component={Link} to="/my-stocks" size="small">My Stocks</Button></Stack>
        {movers.length?movers.slice(0,5).map(row=><Stack key={row.key} direction="row" alignItems="center" justifyContent="space-between" sx={{py:1,borderBottom:1,borderColor:'divider',gap:1}}><Box><Typography fontWeight={650}>{row.symbol}</Typography><Typography variant="caption" color="text.secondary">{row.exchange??'NSE'}</Typography></Box><Box textAlign="right"><Typography fontWeight={650} color={row.impact>=0n?'success.main':'error.main'}>{signedMoney(row.impact)}</Typography><Typography variant="body2" color={row.change>=0?'success.main':'error.main'}>{signedPct(row.change)}</Typography></Box></Stack>):<Typography variant="body2" color="text.secondary">No closing-price pairs available for your holdings.</Typography>}
        <Typography variant="caption" color="text.secondary" sx={{display:'block',mt:1.5}}>Observed close moves on current quantities, ranked by rupee impact. {movers.length}/{holdings.length} covered; unadjusted, not personal returns.</Typography></Paper>
      <Paper variant="outlined" sx={panel}><Attention pulse={pulse} compact/><Button component={Link} to="/watchlist" size="small" sx={{mt:1}}>Watchlist · {brief.watchCount}</Button></Paper>
    </Box>
  </>;
}
