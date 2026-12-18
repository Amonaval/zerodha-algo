import { Link } from 'react-router';
import { useMemo,useState } from 'react';
import { Alert, Box, Button, Chip, Paper, useMediaQuery, Stack, TextField, Typography } from '@mui/material';
import {units,summarizePortfolio,summarizeValuation,rupees,percentChange} from './portfolioCostMath.js';
import { buildToday } from './todayBriefModel.js';
import {buildPulse,signedPct,signedMoney} from './marketPulseMath.js';
import BriefReview from './BriefReview.jsx';
import MarketPulse from './MarketPulse.jsx';
import Attention from './Attention.jsx';
import CompanyEvents from './CompanyEvents.jsx';
import { MetricCard } from '../design-system/components';
import { HELP } from '../components/Help/helpContent';

const layouts=['Focus','Classic','Detailed'];
const layoutKey='equitysaar.today.layout';
function readLayouts(){
  // Keep the old browser-wide choice until a screen size gets its own preference.
  function read(key){
    try{
      const value=localStorage.getItem(key);
      return layouts.includes(value)?value:null;
    }catch{return null;}
  }
  const previous=read(layoutKey);
  return {
    mobile:read(layoutKey+'.mobile')??previous??'Focus',
    desktop:read(layoutKey+'.desktop')??previous??'Detailed',
  };
}
const filters=[['all','All stocks'],['owned','Holdings only'],['untracked','Not followed'],['watch','Watchlist only']];
const sourceText={manual:'Saved manual holding',csv:'Saved CSV holding',unknown:'Saved holding (source unknown)',broker:'Reviewed Zerodha',combined:'Manual and Zerodha',watchlist:'Saved watchlist'};
function matches(row,filter){
  return filter==='all'||(filter==='owned'&&row.owned)||(filter==='untracked'&&row.owned&&!row.tracked)||(filter==='watch'&&!row.owned);
}
export default function TodayBrief({holdings,watchlist,market,receivedAt,disabled,onTrack,embedded=false,effective=false,complete=true,brokerValuation=null,actions,signals,tools}){
  const [filter,setFilter]=useState('all');
  const [expanded,setExpanded]=useState(false);
  const [showDetails,setShowDetails]=useState(false);
  const [section,setSection]=useState(null);
  const small=useMediaQuery('(max-width:899px)');
  const screen=small?'mobile':'desktop';
  const [preferences,setPreferences]=useState(readLayouts);
  const current=preferences[screen];
  const focus=current==='Focus';
  function selectLayout(next){
    setSection(null);
    setShowDetails(false);
    setPreferences(prev=>({...prev,[screen]:next}));
    try{localStorage.setItem(layoutKey+'.'+screen,next);}catch{/* Keep the in-memory choice. */}
  }
  const [quickSymbol,setQuickSymbol]=useState('');
  const brief=useMemo(()=>buildToday(holdings,watchlist,{effective,complete}),[holdings,watchlist,effective,complete]);
  const pulse=useMemo(()=>buildPulse(holdings,brief,market,{complete}),[holdings,brief,market,complete]);
  const rows=brief.available?brief.rows.filter(row=>matches(row,filter)):[];
  const shown=expanded?rows:rows.slice(0,6);
  const briefKey=useMemo(()=>JSON.stringify([holdings,watchlist,market]),[holdings,watchlist,market]);
  const loaded=Number.isFinite(receivedAt)?new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(receivedAt):null;
  if(embedded)return <Box component="section" aria-labelledby="account-today-heading"><Stack spacing={1.5}>
    <Box sx={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:1}}>
      <Typography id="account-today-heading" component="h1" sx={{mr:"auto",fontSize:{xs:26,md:32},fontWeight:750}}>Today</Typography>
      <TextField select size="small" label={small?'Mobile layout':'Desktop layout'} value={current} onChange={event=>selectLayout(event.target.value)}
        slotProps={{select:{native:true}}} sx={{minWidth:138,'& .MuiInputBase-root':{minHeight:44}}}>
        {layouts.map(label=><option key={label} value={label}>{label}</option>)}
      </TextField>
      <Typography variant="caption" color="text.secondary" sx={{order:1,width:'100%',overflowWrap:'anywhere'}}>{market?.session?(market.synthetic?'Synthetic demo · '+market.source+' · ':'Market close · ')+market.session:'Your investment briefing'}</Typography>
      <Box sx={{display:'flex',justifyContent:'flex-end'}}>{actions}</Box>
    </Box>
    <CompactOverview focus={focus} classic={current==='Classic'} holdings={holdings} watchlist={watchlist} market={market} brief={brief} pulse={pulse} complete={complete} brokerValuation={brokerValuation}/>
    {brief.available&&brief.uniqueCount===0&&<Stack component="form" direction={{xs:'column',sm:'row'}} sx={{gap:1}} onSubmit={e=>{e.preventDefault();if(/^[A-Z0-9&-]{1,20}$/.test(quickSymbol)&&!disabled)onTrack(quickSymbol);}}><TextField label="First NSE stock" size="small" value={quickSymbol} onChange={e=>setQuickSymbol(e.target.value.toUpperCase())}/><Button type="submit" variant="contained" disabled={disabled||!/^[A-Z0-9&-]{1,20}$/.test(quickSymbol)}>Track first stock</Button></Stack>}
    {focus&&<Button sx={{minHeight:44}} aria-expanded={!!section} onClick={()=>setSection(section?null:'Prices & filings')}>{section?'Hide review':'View prices, filings & tools →'}</Button>}
    <Paper id="daily-review" hidden={focus&&!section} variant="outlined" sx={{...panel,scrollMarginTop:80}}>
      <Stack direction="row" sx={{alignItems:'center',justifyContent:'space-between'}}>
        <Typography component="h2" sx={{fontSize:18,fontWeight:700}}>Explore today</Typography>
        <Button size="small" onClick={()=>{setShowDetails(section!=='all');setSection(section==='all'?null:'all');}} aria-expanded={section==='all'}>{section==='all'?'Show summary':'Expand all'}</Button>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{my:1}}>
        {pulse.available?'Comparable closes · '+pulse.covered+'/'+pulse.total:'Comparable prices unavailable.'}
        {' '}{market?.events&&!market.events.stale?' · Company updates · '+market.events.items.length:'Current disclosures unavailable.'}
      </Typography>
      <Box sx={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:1}}>
        {['Prices & filings',...(signals?['Market signals']:[]),...(tools?['Tools']:[])].map(label=>
          <Button key={label} size="small" sx={{minHeight:44,lineHeight:1.3}} variant={section===label||section==='all'?'contained':'outlined'}
            aria-expanded={section===label||section==='all'} onClick={()=>setSection(section===label?null:label)}>{label}</Button>)}
      </Box>
      <Stack spacing={2} sx={{mt:2,display:section==='Prices & filings'||section==='all'?'flex':'none'}}>
        <MarketPulse compact pulse={pulse} market={market}/>
        {brief.available&&brief.uniqueCount>0&&<>
          <CompanyEvents market={market} brief={brief}/>
          <Box><Button size="small" onClick={()=>setShowDetails(v=>!v)}>{showDetails?'Hide stock review list':'Show stock review list'}</Button>{showDetails&&<Box component="ul" aria-label="Personal stock review list" sx={{listStyle:'none',p:0}}>{brief.rows.map(row=><Box component="li" key={row.symbol} sx={{display:'flex',justifyContent:'space-between',py:1}}><Typography>{row.symbol}</Typography>{row.owned&&!row.tracked&&!row.symbol.includes(':')&&<Button disabled={disabled||brief.watchCapacity===0} aria-label={'Track '+row.symbol+' from Today'} onClick={()=>onTrack(row.symbol)}>Add to Watchlist</Button>}</Box>)}</Box>}</Box>
          <BriefReview key={briefKey} pulse={pulse} market={market}/>
        </>}
        {loaded&&<Typography variant="caption">Workspace loaded at {loaded} IST.</Typography>}
      </Stack>
      <Box hidden={section!=='Market signals'&&section!=='all'}>{signals}</Box>
      {(section==='Tools'||section==='all')&&tools}
      <Typography variant="caption" color="text.secondary" sx={{display:'block',mt:1.5}}>{HELP['/'][1]}</Typography>
    </Paper>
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

const panel={p:{xs:1.5,md:2},borderRadius:2,minWidth:0};
const metricNumber={fontSize:{xs:24,md:30},fontWeight:750,fontVariantNumeric:'tabular-nums',lineHeight:1.25,overflowWrap:'anywhere'};
function CompactOverview({focus,classic,holdings,watchlist,market,brief,pulse,complete,brokerValuation}){
  const [tab,setTab]=useState('Movers');
  if(!brief.available)return <Alert severity="warning">Saved records need review.</Alert>;
  const cost=summarizePortfolio(holdings,watchlist),valuation=summarizeValuation(holdings,watchlist,market);
  const full=complete&&valuation.value!==null;
  const knownValue=full?valuation.value:valuation.coveredValue;
  const fullChange=pulse.change??pulse.observedChange;
  const change=fullChange??pulse.coveredObservedChange;
  const changePct=pulse.change!==null?pulse.returnPct:pulse.coveredObservedPct;
  const coveredProfit=valuation.coveredValue===null?null:valuation.coveredValue-valuation.coveredCost;
  const gain=full?valuation.profit:coveredProfit;
  const gainPct=gain===null?null:percentChange(gain,valuation.coveredCost);
  const snapshots=market?.stale===false?market.indexSnapshots||[]:[];
  const indexes=snapshots.length?snapshots:!pulse.available?[]:market.indices.map(row=>({
    symbol:row.symbol,price:units(row.close)===null?null:Number(row.close),
    change:pulse.indices.find(index=>index.symbol===row.symbol)?.changePct
  }));
  const names={NIFTY50:'Nifty 50',NIFTYBANK:'Bank Nifty',INDIAVIX:'India VIX',NIFTYMIDCAP100:'Nifty Midcap 100',NIFTYSMALLCAP100:'Nifty Smallcap 100'};
  const movers=[...pulse.observedContributions].sort((a,b)=>{const x=a.impact<0n?-a.impact:a.impact,y=b.impact<0n?-b.impact:b.impact;return x===y?a.symbol.localeCompare(b.symbol):x>y?-1:1;});
  const lead=movers[0];
  const rest=full&&pulse.change!==null&&movers.length>1&&lead.impact!==0n?pulse.change-lead.impact:null;
  const overview=<Box><Typography component="h2" sx={{fontSize:19,fontWeight:700,mb:1}}>Market overview</Typography>
      {indexes.length>0?<Box sx={{display:'grid',gridTemplateColumns:{xs:'repeat(2,minmax(0,1fr))',md:'repeat(auto-fit,minmax(155px,1fr))'},gap:1.5}}>{indexes.map(row=><Paper variant="outlined" key={row.symbol} sx={{...panel,py:1,display:"flex",alignItems:"baseline",flexWrap:"wrap",columnGap:1}}><Typography variant="body2" fontWeight={600} color="text.secondary" sx={{width:{xs:"100%",sm:"auto"}}}>{names[row.symbol]||row.symbol}</Typography><Typography sx={{fontSize:18,fontWeight:700,ml:{sm:"auto"},fontVariantNumeric:'tabular-nums'}}>{Number.isFinite(row.price)?row.price.toLocaleString('en-IN',{maximumFractionDigits:2}):'—'}</Typography><Typography sx={{fontWeight:650,color:row.change>0?'success.main':row.change<0?'error.main':'text.secondary'}}>{Number.isFinite(row.change)?signedPct(row.change):'—'}</Typography>{row.asOf&&<Typography variant="caption" color="text.secondary">{new Date(row.asOf).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</Typography>}</Paper>)}</Box>:<Typography color="text.secondary">Index data unavailable.</Typography>}
    </Box>;
  const tone=n=>n>0n?'#6ff0cb':n<0n?'#ffada5':'#fff';
  return <>
    {classic?<>
    <Stack direction="row" sx={{alignItems:'center',justifyContent:'space-between'}}><Typography component="h2" sx={{fontSize:19,fontWeight:700}}>My portfolio</Typography><Button component={Link} to="/portfolio" size="small">View portfolio</Button></Stack>
    <Box sx={{display:'grid',gridTemplateColumns:{xs:'repeat(2,minmax(0,1fr))',lg:'repeat(4,minmax(0,1fr))'},gap:1.5}}>
      <MetricCard label={complete?'Invested amount':'Known invested amount'} value={cost.available&&holdings.length?rupees(cost.total):'—'} detail={brief.holdingCount+(brief.holdingCount===1?' investment':' investments')}/>
      <MetricCard label={full?'Portfolio value':'Priced investments'} value={knownValue===null?'—':rupees(knownValue)} detail={valuation.covered+'/'+valuation.total+' holdings at dated closes'+(full?'':' · Partial coverage')}/>
      <MetricCard label={full?'Unrealised gain / loss':'Gain / loss · covered holdings'} value={gain===null?'—':signedMoney(gain)} detail={gain===null?'Closing prices unavailable':signedPct(gainPct)+' · '+(full?'All holdings':valuation.covered+'/'+valuation.total+' holdings only')} color={gain===null?'text.primary':gain>=0n?'success.main':'error.main'}/>
      <MetricCard label={fullChange===null?'Day movement · covered holdings':'Day movement'} value={change===null?'—':signedMoney(change)} detail={change===null?'No close pairs':signedPct(changePct)+' · '+(fullChange===null?pulse.observedOwnedCovered+'/'+holdings.length+' holdings only · '+(pulse.ownedCovered===pulse.observedOwnedCovered?'Comparable':'Includes unadjusted moves'):pulse.change===null?'Unadjusted closes':'Comparable closes')} color={change===null?'text.primary':change>=0n?'success.main':'error.main'}/>
    </Box>
    </>:
    <Box sx={{borderRadius:3,p:{xs:2,sm:2.75},color:'white',background:'radial-gradient(ellipse at top right,#185766,transparent 65%),linear-gradient(115deg,#112246,#142e49)',fontVariantNumeric:'tabular-nums'}}>
      <Stack direction="row" sx={{alignItems:'center',justifyContent:'space-between'}}>
        <Typography component="h2" sx={{fontWeight:600,fontSize:15}}>{full?'Portfolio value':'Priced investments'}</Typography>
        <Button component={Link} to="/portfolio" size="small" sx={{color:'#b6f9eb'}}>View portfolio →</Button>
      </Stack>
      <Box sx={{display:'grid',gridTemplateColumns:{lg:'minmax(0,1fr) minmax(0,1fr)'},alignItems:'center'}}>
        <Box>
        <Box sx={{display:'flex',alignItems:'baseline',flexWrap:'wrap',columnGap:2}}>
          <Typography sx={{...metricNumber,fontSize:{xs:34,sm:42}}}>{knownValue===null?'—':rupees(knownValue)}</Typography>
          <Typography sx={{color:tone(change),fontWeight:650}}>
            {change===null?'Daily move unavailable':<><span>{signedMoney(change)}</span> · <span>{signedPct(changePct)}</span> {fullChange===null?'on covered holdings':'since prior close'}</>}
          </Typography>
        </Box>
        <Typography variant="caption" sx={{color:'#c4d7ed'}}>{valuation.covered}/{valuation.total} holdings priced{!full&&holdings.length>0?' · Partial coverage':''}
          {change!==null&&(' · '+pulse.observedOwnedCovered+'/'+holdings.length+(pulse.ownedCovered===pulse.observedOwnedCovered?' comparable moves':' moves including unadjusted closes'))}</Typography>
        </Box>
      <Box sx={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:1,
        borderTop:{xs:'1px solid #ffffff38',lg:0},borderLeft:{lg:'1px solid #ffffff38'},
        mt:{xs:1.5,lg:0},pt:{xs:1.5,lg:0},pl:{lg:3}}}>
        <Box><Typography variant="body2" sx={{color:'#c4d7ed'}}>{complete?'Invested amount':'Known invested amount'}</Typography>
          <Typography sx={{...metricNumber,fontSize:{xs:17,sm:22}}}>{cost.available&&holdings.length?rupees(cost.total):'—'}</Typography></Box>
        <Box><Typography variant="body2" sx={{color:'#c4d7ed'}}>{full?'Unrealised gain / loss':'Covered gain / loss'}</Typography>
          <Typography sx={{...metricNumber,fontSize:{xs:17,sm:22},color:tone(gain)}}>{gain===null?'—':<><span>{signedMoney(gain)}</span> <Typography component="span" variant="caption">{signedPct(gainPct)}</Typography></>}</Typography></Box>
      </Box>
      </Box>
    </Box>}
    {brokerValuation?.value!==null&&brokerValuation&&<Paper variant="outlined" sx={panel}>
      <Stack direction={{xs:'column',sm:'row'}} sx={{gap:1.5,justifyContent:'space-between',alignItems:{sm:'center'}}}>
        <Box><Typography variant="body2" fontWeight={600}>Zerodha reported value{brokerValuation.complete?'':' · Partial'}</Typography><Typography sx={{...metricNumber,fontSize:{xs:24,md:28}}}>{rupees(brokerValuation.value)}</Typography></Box>
        <Box><Typography variant="body2" color="text.secondary">{brokerValuation.covered}/{brokerValuation.total} broker rows · last reported prices</Typography>{brokerValuation.profit!==null&&<Typography fontWeight={650} color={brokerValuation.profit>=0n?'success.main':'error.main'}>{signedMoney(brokerValuation.profit)} unrealised</Typography>}<Typography variant="caption" color="text.secondary">Undated marks; separate from closing-price totals.</Typography></Box>
      </Stack></Paper>}
    {classic&&overview}
    {focus&&<Box role="group" aria-label="Today highlights" sx={{display:'flex',borderBottom:1,borderColor:'divider'}}>
      {['Movers','Review','Market'].map(label=>
        <Button key={label} onClick={()=>setTab(label)} aria-pressed={tab===label}
          sx={{flex:1,minHeight:44,borderRadius:0,borderBottom:2,borderColor:tab===label?'primary.main':'transparent',color:tab===label?'primary.main':'text.secondary'}}>{label}</Button>)}
    </Box>}
    {(!focus||tab!=='Market')&&<Box sx={{display:'grid',gridTemplateColumns:focus?'minmax(0,1fr)':{xs:'1fr',md:'minmax(0,1.15fr) minmax(0,1fr)'},gap:2,alignItems:'start'}}>
      {(!focus||tab==='Movers')&&<Paper variant="outlined" sx={panel}><Stack direction="row" sx={{alignItems:'center',justifyContent:'space-between',mb:1}}><Typography component="h2" sx={{fontSize:18,fontWeight:700}}>{classic?'Top portfolio movers':'What drove the move?'}</Typography><Button component={Link} to="/my-stocks" size="small">My Stocks</Button></Stack>
        {!classic&&rest!==null&&<Typography sx={{mb:1.5,fontSize:16,lineHeight:1.45}}>
          <strong>{lead.exchange==='BSE'?'BSE:':''}{lead.symbol}</strong> {lead.impact>0n?'added':'reduced the total by'} <strong>{rupees(lead.impact<0n?-lead.impact:lead.impact)}</strong>.
          {' '}Your other holdings {rest===0n?'broke even':(rest>0n?'gained ':'lost ')+rupees(rest<0n?-rest:rest)+' combined'}.
        </Typography>}
        {movers.length?movers.slice(0,focus?3:5).map(row=>{
          const color=row.impact>0n?'success.main':row.impact<0n?'error.main':'text.secondary';
          const width=lead.impact===0n?0:Math.abs(Number(row.impact)/Number(lead.impact))*100;
          return <Box key={row.key} sx={{py:.75}}>
            <Box sx={{display:'flex',alignItems:'baseline',gap:1,flexWrap:'wrap',fontVariantNumeric:'tabular-nums'}}>
              <Typography variant="body2" sx={{fontWeight:650,overflowWrap:'anywhere'}}>{row.exchange==='BSE'?'BSE:':''}{row.symbol}</Typography>
              <Typography variant="caption" color="text.secondary">{signedPct(row.change)}</Typography>
              <Typography variant="body2" sx={{ml:'auto',fontWeight:700,color}}>{signedMoney(row.impact)}</Typography>
            </Box>
            {!classic&&<Box aria-hidden sx={{mt:.5,height:5,borderRadius:2,bgcolor:'action.hover'}}>
              <Box sx={{height:1,width:width+'%',borderRadius:2,bgcolor:color}}/>
            </Box>}
          </Box>;
        }):<Typography variant="body2" color="text.secondary">No closing-price pairs available for your holdings.</Typography>}
        {!classic&&full&&pulse.benchmarkGap!==null&&<Typography variant="body2" sx={{mt:1.5,p:1.25,bgcolor:'action.hover',borderRadius:1.5,fontWeight:600}}>
          {pulse.benchmarkGap===0?'In line with Nifty 50':Math.abs(pulse.benchmarkGap).toFixed(2)+' percentage points '+(pulse.benchmarkGap>0?'ahead of':'behind')+' Nifty 50'} over the same closes.
        </Typography>}
        <Typography variant="caption" color="text.secondary" sx={{display:'block',mt:1}}>Showing {Math.min(movers.length,focus?3:5)} of {movers.length} priced moves at current quantities. Actual returns may differ.</Typography>
      </Paper>}
      {(!focus||tab==='Review')&&<Paper variant="outlined" sx={panel}><Attention pulse={pulse} compact events={market?.events}/><Button component={Link} to="/watchlist" size="small" sx={{mt:1}}>Watchlist · {brief.watchCount}</Button></Paper>}
    </Box>}
    {!classic&&(!focus||tab==='Market')&&overview}
  </>;
}
