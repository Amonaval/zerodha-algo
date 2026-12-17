import { useState, useEffect } from 'react';
import {
  Box, Typography, TextField, Button, Alert, Chip, Table, TableHead, TableRow, TableCell,
  TableBody, Collapse, CircularProgress,
} from '@mui/material';
import {Link} from 'react-router';
import {brokerStockRows} from '../../services/brokerStocks';
import {useInvestmentResearch} from '../../services/useInvestmentResearch';
import {buildToday} from '../../account/todayBriefModel';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ExpandLess from '@mui/icons-material/ExpandLess';
import {LineChart,Line,XAxis,YAxis,Tooltip,ResponsiveContainer} from 'recharts';
import {useChartPalette} from '../../design-system/charts';
import {watchEvidence} from '../../services/scopedResearch';
import { usePrivateQuery, usePrivateScope } from '../../services/PrivateQueryProvider';
import { readAccountWatchlist,writeAccountWatchlist } from '../../services/accountWatchlist';
import {writeScopedHolding} from '../../services/scopedHoldings';
import HoldingsEditor from '../Portfolio/HoldingsEditor';
import { confirmPrivateWrite,invalidatePrivateFeatures } from '../../services/privateQuery';
import { track } from '../../services/usage';
import { PageHeader, PriceDisplay, PercentChange, StockIdentity, FinancialTable, StatePanel } from '../../design-system/components';



const TREND = {
  uptrend: ['Uptrend', 'success'], above_sma20: ['Above 20-day avg', 'default'],
  downtrend: ['Downtrend', 'error'], below_sma20: ['Below 20-day avg', 'warning'],
};
const MOMENTUM = {
  extreme_oversold: 'Very oversold', oversold: 'Oversold', building: 'Building',
  momentum: 'Strong momentum', strong: 'Very strong', overbought: 'Overbought',
};
const SIGNAL_COLOR = { positive: 'success', risk: 'error', neutral: 'default' };

function CloseHistory({history,symbol}){
  const palette=useChartPalette();
  if(!Array.isArray(history)||history.length<2)return null;
  return <Box sx={{my:2,minWidth:0}} role="img" aria-label={symbol+' historical daily close chart'}>
    <Typography variant="caption" color="text.secondary">Historical daily closes · unadjusted price series, not adjusted returns</Typography>
    <ResponsiveContainer width="100%" height={160}>
      <LineChart data={history}>
        <XAxis dataKey="date" minTickGap={32} tick={{fontSize:10,fill:palette.text}}/>
        <YAxis domain={['auto','auto']} tick={{fontSize:10,fill:palette.text}} width={56}/>
        <Tooltip contentStyle={palette.tooltip}/>
        <Line type="linear" dataKey="close" stroke={palette.primary} dot={false} isAnimationActive={false}/>
      </LineChart>
    </ResponsiveContainer>
  </Box>;
}
function missingObservation(item){
  if(item.broker&&item.broker.exchange!=='NSE')return 'No exchange-matched daily research available.';
  switch(item.status){
    case 'practice':return 'Practice prices are excluded for Zerodha holdings.';
    case 'noPersonalFeed':return 'No daily coverage for this symbol. Personal symbol research is unavailable.';
    case 'capacity':return 'Outside the 125-symbol daily request limit.';
    case 'invalid':return 'The provider did not recognize this NSE symbol.';
    case 'failed':return 'Daily provider unavailable. Retry later.';
    case 'pending':return 'Waiting for the next daily data window.';
    default:return 'No approved observation for this stock.';
  }
}
function Row({ item, onRemove, onRemoveHolding, busy, watchlistOnly }) {
  const [confirmRemove,setConfirmRemove]=useState(false);
  const [open, setOpen] = useState(false);
  const membership = <Typography variant="caption" color="text.secondary" display="block">
    {watchlistOnly?'Following':item.manual?'Manually entered':item.broker?'Broker holding':null}
    
    {item.broker && <Box component="span" display="block">
      Zerodha · {item.broker.exchange || '—'} · Qty {item.broker.quantity ?? '—'}{item.broker.t1Quantity>0?` + ${item.broker.t1Quantity} pending delivery`:''}
      {(item.ownershipReason||(!item.broker.pendingEligible&&item.broker.reviewReason))&&<Box component="span" display="block">{item.ownershipReason||item.broker.reviewReason}</Box>}
    </Box>}
  </Typography>;
  const unfollow = watchlistOnly&&item.tracked && <Button aria-label={`Remove ${item.symbol}`} size="small"
    disabled={busy} onClick={() => onRemove(item.symbol)}>Unfollow</Button>;
  const removeHolding=!watchlistOnly&&item.manual&&<>{confirmRemove?<><Button color="error" size="small" disabled={busy} onClick={async()=>{await onRemoveHolding(item.manualSymbol??item.symbol);setConfirmRemove(false);}}>Confirm remove</Button><Button size="small" onClick={()=>setConfirmRemove(false)}>Cancel</Button></>:<Button color="error" size="small" disabled={busy} aria-label={'Remove manual holding '+item.symbol} onClick={()=>setConfirmRemove(true)}>Remove</Button>}</>;
  if (item.pending) {
    return (
      <TableRow>
        <TableCell><b>{item.symbol}</b> {membership}</TableCell>
        <TableCell align="right">{item.broker?.lastPrice ? <>
          <PriceDisplay value={item.broker.lastPrice} />
          <Typography variant="caption" display="block">Zerodha last price · undated</Typography>
        </> : '—'}</TableCell>
        <TableCell colSpan={3}><Typography variant="body2" color="text.secondary">{missingObservation(item)}</Typography></TableCell>
        <TableCell align="right">{unfollow}{removeHolding}</TableCell>
      </TableRow>
    );
  }
  const [trendLabel, trendColor] = TREND[item.state?.trendBias] || ['—', 'default'];
  return (
    <>
      <TableRow hover>
        <TableCell><StockIdentity symbol={item.symbol} sector={item.sector} /> {membership}</TableCell>
        <TableCell align="right"><PriceDisplay value={item.price} /></TableCell>
        <TableCell align="right"><PercentChange value={item.changePct} />
          {item.observed&&<Typography variant="caption" display="block">Unadjusted</Typography>}
        </TableCell>
        <TableCell>
          <Chip size="small" label={trendLabel} color={trendColor} sx={{ mr: 0.5 }} />
          <Chip size="small" variant="outlined" label={MOMENTUM[item.state?.rsiZone] || '—'} />
        </TableCell>
        <TableCell><Typography variant="caption" sx={{ color: "text.secondary" }}>{item.candleDate ? `Close of ${item.candleDate}` : "Date unavailable"}</Typography>{(item.status === "failed" || item.status === "invalid") && <Chip size="small" color="warning" variant="outlined" label={item.status === "failed" ? "Historical · not current" : "Symbol unavailable"} />}</TableCell>
        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
          <Button size="small" aria-expanded={open} endIcon={open ? <ExpandLess /> : <ExpandMore />} onClick={() => { if (!open && !item.broker) track('why_clicked', { symbol: item.symbol, page: 'my_stocks' }); setOpen(!open); }}>Why?</Button>
          {unfollow}{removeHolding}
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell colSpan={6} sx={{ py: 0, border: open ? undefined : 0 }}>
          <Collapse in={open} unmountOnExit>
            <Box sx={{ py: 1.5 }}>
              <Typography variant="body2" sx={{ mb: 1 }}>{item.summary}</Typography>
              {(item.signals || []).map((s, i) => (
                <Box key={i} sx={{ mb: 0.5 }}>
                  <Chip size="small" label={s.label} color={SIGNAL_COLOR[s.type]} variant="outlined" sx={{ mr: 1 }} />
                  <Typography variant="caption" sx={{ color: "text.secondary" }}>{s.detail}</Typography>
                </Box>
              ))}
              {item.technicals&&<Typography variant="body2" sx={{mt:1}}>RSI: {item.technicals.rsi??'—'} · SMA 20: {item.technicals.sma20??'—'} · SMA 50: {item.technicals.sma50??'—'} · MACD histogram: {item.technicals.macd?.histogram??'—'}</Typography>}
              {item.keyLevels && <Typography variant="body2">Support {item.keyLevels.support ?? '—'} · Resistance {item.keyLevels.resistance ?? '—'}</Typography>}
              <CloseHistory history={item.priceHistory} symbol={item.symbol}/>
              <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
                Source: {item.source}. Daily observations for research only.
              </Typography>
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
}

export default function MyStocks({watchlistOnly=false}) {
  const scope = usePrivateScope();
  const {query:research,ownership,snapshot,brokerError,brokerPending,brokerConfirmed,reviewRequired,refreshBroker,brokerRefreshing}=useInvestmentResearch(scope);
  const query=usePrivateQuery('watchlist',{},({subject,mode,signal})=>readAccountWatchlist(subject,signal,mode));
  // Membership can change before the observations refetch completes.
  const data=query.data;
  const [filter,setFilter]=useState('all');
  const brief=data&&ownership&&buildToday(watchlistOnly||filter==='all'?ownership.combined:ownership.manual,data.items,{effective:!!snapshot,complete:ownership.complete.combined&&brokerConfirmed});
  const manualSymbols=new Map(ownership?.manual.map(row=>[row.symbol,row.symbol])??[]);
  if(filter==='all')for(const overlap of ownership?.overlaps??[]){
    if(overlap.crossExchange&&overlap.decision==='same')manualSymbols.set(overlap.row.exchange==='BSE'?'BSE:'+overlap.row.symbol:overlap.row.symbol,overlap.existing.symbol);
  }
  const unresolved=new Map(ownership?.unresolved.map(item=>[item.row,item.reason])??[]);
  const stocks=brief?.available?(watchlistOnly?brief.rows.filter(row=>row.tracked):brokerStockRows(brief.rows.filter(row=>row.owned),snapshot?.rows||[])):null;
  const rows=stocks?.map(row=>{
    row={...row,manual:manualSymbols.has(row.symbol),manualSymbol:manualSymbols.get(row.symbol),ownershipReason:unresolved.get(row.broker)};
    if(row.pending)return row;
    if(row.broker&&research.data.market&&research.data.market.synthetic!==false)return {...row,pending:true,status:'practice'};
    const item=watchEvidence(research.data,row);
    if(item.broker&&item.status==='unavailable'&&research.data.researchAccess!=='personal')
      return {...item,status:'noPersonalFeed'};
    return item;
  }).filter(row=>watchlistOnly||filter==='all'||(filter==='owned'&&row.manual)||(filter==='broker'&&row.broker));
  const [input, setInput] = useState('');
  const [writeError, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const error = writeError || (query.error && (query.error.response?.data?.error || 'Could not load your stocks'));

  useEffect(() => { track('my_stocks_opened'); }, []);
  const reportWriteError=async(err,fallback)=>{
    if(err.message==='saved_refresh_failed'){
      setError('Change saved, but the watchlist could not be refreshed. Retry before editing again.');
      await invalidatePrivateFeatures(scope,['watchlist','today','research-observations']);
    }else if(err.message==='conflict'){
      setError('Watchlist changed or symbol already exists. Refresh and retry.');
      await invalidatePrivateFeatures(scope,['watchlist','today','research-observations']);
    }else setError(err.response?.data?.error||fallback);
  };

  const add = async (e) => {
    e.preventDefault();
    if (!input.trim() || busy) return;
    setBusy(true); setError(null);
    try {
      const next=await writeAccountWatchlist(scope,'add',{symbol:input.trim().toUpperCase()});
      if (await confirmPrivateWrite(scope, 'watchlist', {}, next, ['today', 'morning-brief','research-observations'])) {
        setInput(''); track('stocks_added', { symbol: input.toUpperCase() });
        if (next.symbols?.length >= 5) track('watchlist_ready', { count: next.symbols.length });
      }
    } catch (err) { await reportWriteError(err,'Could not add that stock'); }
    finally { setBusy(false); }
  };

  const remove = async (symbol) => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const next=await writeAccountWatchlist(scope,'remove',{symbol,revision:data.items.find(row=>row.symbol===symbol)?.revision});
      if (await confirmPrivateWrite(scope, 'watchlist', {}, next, ['today', 'morning-brief','research-observations'])) track('stocks_removed', { symbol });
    } catch (err) { await reportWriteError(err,'Could not remove that stock'); }
    finally { setBusy(false); }
  };

  const removeHolding=async symbol=>{
    if(busy)return;
    const row=ownership?.manual.find(item=>item.symbol===symbol);
    if(!row)return;
    setBusy(true);setError(null);
    try{
      const next=await writeScopedHolding(scope,'remove',{symbol:row.symbol,revision:row.revision});
      await confirmPrivateWrite(scope,'holdings',{},next,['portfolio','today','research-observations']);
    }catch(err){setError(err.message==='conflict'?'Holding changed. Refresh and try again.':'Could not confirm removal. Refresh before retrying.');await invalidatePrivateFeatures(scope,['holdings','portfolio','today','research-observations']);}
    finally{setBusy(false);}
  };
  return (
    <Box>
      <PageHeader title={watchlistOnly?'Watchlist':'My Stocks'} description={watchlistOnly?`Follow companies and ETFs without adding them to your investments.${data?` ${data.symbols.length} of ${data.cap} symbols used.`:''}`:'Your manually entered and broker-reported investments.'} actions={<Button component={Link} to={watchlistOnly?'/my-stocks':'/watchlist'}>{watchlistOnly?'My Stocks':'Watchlist'}</Button>}/>

      {!watchlistOnly&&snapshot&&<Alert severity="info" sx={{mb:2}} action={<Button size="small" disabled={brokerRefreshing} onClick={()=>void refreshBroker()}>{brokerRefreshing?'Reading…':'Refresh holdings'}</Button>}>
        {snapshot.rows.length} Zerodha rows read at {new Date(snapshot.receivedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST.
        Read-only in this tab until reload or expiry. {research.data?.market?.synthetic && 'Practice prices apply only to saved stocks.'} Eligible reviewed holdings are represented in Today and Portfolio Intelligence. Saved manual holdings remain separate.
      </Alert>}
      {!watchlistOnly&&reviewRequired&&<Alert severity="info" sx={{mb:2}} action={<Button component={Link} to="/settings">Review holdings</Button>}>Zerodha is connected. Review holdings once to include them in your research.</Alert>}
      {!watchlistOnly&&brokerPending&&<Alert severity="info" sx={{mb:2}}>Checking reviewed Zerodha holdings.</Alert>}
      {!watchlistOnly&&brokerError&&<Alert severity="warning" action={<Button component={Link} to="/settings">Review in Settings</Button>}>Zerodha connection or refresh could not be confirmed. Review holdings in Settings.</Alert>}
      {!watchlistOnly&&<Box role="group" aria-label="Stock source" sx={{display:'flex',gap:1,flexWrap:'wrap',mb:2}}>
        {Object.entries({all:'All',owned:'Owned (manually entered)',broker:'Broker'}).map(([id,label])=>
          <Button key={id} size="small" variant={filter===id?'contained':'outlined'} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</Button>)}
      </Box>}
      {!watchlistOnly&&ownership?.unresolved.length>0&&<Alert severity="warning" sx={{mb:2}} action={<Button component={Link} to="/portfolio">Review ownership</Button>}>{ownership.unresolved.length} broker rows need review. Unresolved quantities are not added to combined totals.</Alert>}
      {watchlistOnly&&<Box component="form" onSubmit={add} sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1, mb: 2 }}>
        <TextField size="small" label="Add NSE symbol (e.g. INFY)" value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())} slotProps={{ htmlInput: { maxLength: 20 } }} />
        <Button type="submit" variant="contained" disabled={busy || !input.trim() || (!data||query.isError) || (data && data.symbols.length >= data.cap)}>
          {busy ? <CircularProgress size={20} /> : 'Add'}
        </Button>
      </Box>}
      {!watchlistOnly&&<Box component="details" open={filter==='owned'?true:undefined} sx={{mb:2}}><Typography component="summary" sx={{cursor:'pointer',fontWeight:600}}>Add or edit manually entered holdings</Typography><HoldingsEditor/></Box>}

      {error && <Alert severity="error" action={query.error && <Button size="small" onClick={() => { setError(null); void query.refetch(); }}>Retry</Button>} onClose={writeError ? () => setError(null) : undefined} sx={{ mb: 2 }}>{error}</Alert>}
      {!rows && !error && !research.isError && (!data || !research.data) && <StatePanel kind="loading" title="Loading your watchlist" />}

      {rows?.length === 0 && (
        <StatePanel title={watchlistOnly?'Your watchlist is empty':'No investments in this view'} detail={watchlistOnly?'Add an NSE symbol to follow.':'Add a manual holding or connect Zerodha in Settings.'} />
      )}

      {(research.isError || brief?.available===false) && <Alert severity="error" action={<Button onClick={()=>{void query.refetch();void research.refetch();}}>Retry</Button>}>Could not load your holdings and follows.</Alert>}
      {research.data?.marketStatus==='approval_required' && <Alert severity="info">No approved daily feed is available. You can still manage your holdings and follows.</Alert>}
      {research.data?.marketStatus==='provider_unavailable'&&<Alert severity="warning" action={<Button onClick={()=>research.refetch()}>Retry observations</Button>}>Market observations could not be loaded. Your saved stocks are unchanged.</Alert>}
      {research.data?.market&&<Typography variant="caption">{research.data.market.source} · {research.data.market.session} · {research.data.market.stale?'Historical':'Daily close'}</Typography>}
      {rows?.length > 0 && (
        <FinancialTable>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Stock</TableCell><TableCell align="right">Price</TableCell>
                <TableCell align="right">Day</TableCell><TableCell>Where it stands</TableCell>
                <TableCell>As of</TableCell><TableCell />
              </TableRow>
            </TableHead>
            <TableBody>{rows.map((it,index) => <Row key={it.brokerOnly?'broker:'+it.symbol+':'+index:it.symbol} item={it} onRemove={remove} onRemoveHolding={removeHolding} watchlistOnly={watchlistOnly} busy={busy||query.isError} />)}</TableBody>
          </Table>
        </FinancialTable>
      )}
    </Box>
  );
}
