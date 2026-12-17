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
function Row({ item, onRemove, busy }) {
  const [open, setOpen] = useState(false);
  const membership = <Typography variant="caption" color="text.secondary" display="block">
    {item.owned ? (item.tracked ? 'Owned · Following' : 'Owned') : item.tracked ? 'Following' : item.broker?'Ownership review needed':null}
    {item.manual&&<Box component="span" display="block">Saved manual / CSV</Box>}
    {item.broker && <Box component="span" display="block">
      Zerodha · {item.broker.exchange || '—'} · Qty {item.broker.quantity ?? '—'} · T1 {item.broker.t1Quantity ?? '—'}
      {(item.ownershipReason||item.broker.reviewReason) && <Box component="span" display="block">{item.ownershipReason||item.broker.reviewReason}</Box>}
    </Box>}
  </Typography>;
  const unfollow = item.tracked && <Button aria-label={`Remove ${item.symbol}`} size="small"
    disabled={busy} onClick={() => onRemove(item.symbol)}>Unfollow</Button>;
  if (item.pending) {
    return (
      <TableRow>
        <TableCell><b>{item.symbol}</b> {membership}</TableCell>
        <TableCell align="right">{item.broker?.lastPrice ? <>
          <PriceDisplay value={item.broker.lastPrice} />
          <Typography variant="caption" display="block">Zerodha last price · undated</Typography>
        </> : '—'}</TableCell>
        <TableCell colSpan={3}><Typography variant="body2" color="text.secondary">{missingObservation(item)}</Typography></TableCell>
        <TableCell align="right">{unfollow}</TableCell>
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
          {unfollow}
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

export default function MyStocks() {
  const scope = usePrivateScope();
  const {query:research,ownership,snapshot,brokerError,brokerPending,brokerConfirmed,reviewRequired,refreshBroker,brokerRefreshing}=useInvestmentResearch(scope);
  const query=usePrivateQuery('watchlist',{},({subject,mode,signal})=>readAccountWatchlist(subject,signal,mode));
  // Membership can change before the observations refetch completes.
  const data=query.data;
  const brief=data&&ownership&&buildToday(ownership.combined,data.items,{effective:!!snapshot,complete:ownership.complete.combined&&brokerConfirmed});
  const manualSymbols=new Set(ownership?.manual.map(row=>row.exchange==='BSE'?'BSE:'+row.symbol:row.symbol)??[]);
  const unresolved=new Map(ownership?.unresolved.map(item=>[item.row,item.reason])??[]);
  const stocks=brief?.available ? brokerStockRows(brief.rows,snapshot?.rows||[]) : null;
  const [filter,setFilter]=useState('all');
  const rows=stocks?.map(row=>{
    row={...row,manual:manualSymbols.has(row.symbol),ownershipReason:unresolved.get(row.broker)};
    if(row.pending)return row;
    if(row.broker&&research.data.market&&research.data.market.synthetic!==false)return {...row,pending:true,status:'practice'};
    const item=watchEvidence(research.data,row);
    if(item.broker&&item.status==='unavailable'&&research.data.researchAccess!=='personal')
      return {...item,status:'noPersonalFeed'};
    return item;
  }).filter(row=>filter==='all'||(filter==='owned'&&row.owned)||(filter==='zerodha'&&row.broker)||
    (filter==='manual'&&row.manual)||(filter==='watchlist'&&row.tracked));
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

  return (
    <Box>
      <PageHeader title="My Stocks" description={`Owned stocks appear automatically. Unfollowing keeps your holdings.${data ? ` ${data.symbols.length} of ${data.cap} follows used.` : ''}`} />

      {snapshot&&<Alert severity="info" sx={{mb:2}} action={<Button size="small" disabled={brokerRefreshing} onClick={()=>void refreshBroker()}>{brokerRefreshing?'Reading…':'Refresh holdings'}</Button>}>
        {snapshot.rows.length} Zerodha rows read at {new Date(snapshot.receivedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST.
        Read-only in this tab until reload or expiry. {research.data?.market?.synthetic && 'Practice prices apply only to saved stocks.'} Eligible reviewed holdings are represented in Today and Portfolio Intelligence. Saved manual holdings remain separate.
      </Alert>}
      {reviewRequired&&<Alert severity="info" sx={{mb:2}} action={<Button component={Link} to="/settings">Review holdings</Button>}>Zerodha is connected. Review holdings once to include them in your research.</Alert>}
      {brokerPending&&<Alert severity="info" sx={{mb:2}}>Checking reviewed Zerodha holdings.</Alert>}
      {brokerError&&<Alert severity="warning" action={<Button component={Link} to="/settings">Review in Settings</Button>}>Zerodha refresh or connection review is incomplete. Last reviewed rows may be shown only for a revalidated connection. Read holdings again in Settings. Saved stocks are unchanged.</Alert>}
      <Box role="group" aria-label="Stock source" sx={{display:'flex',gap:1,flexWrap:'wrap',mb:2}}>
        {Object.entries({all:'All',owned:'Owned',zerodha:'Zerodha',manual:'Manual',watchlist:'Watchlist'}).map(([id,label])=>
          <Button key={id} size="small" variant={filter===id?'contained':'outlined'} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</Button>)}
      </Box>
      {ownership?.unresolved.length>0&&<Alert severity="warning" sx={{mb:2}} action={<Button component={Link} to="/portfolio">Review ownership</Button>}>{ownership.unresolved.length} broker rows need review. Unresolved quantities are not added to combined totals.</Alert>}
      <Box component="form" onSubmit={add} sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1, mb: 2 }}>
        <TextField size="small" label="Add NSE symbol (e.g. INFY)" value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())} slotProps={{ htmlInput: { maxLength: 20 } }} />
        <Button type="submit" variant="contained" disabled={busy || !input.trim() || (!data||query.isError) || (data && data.symbols.length >= data.cap)}>
          {busy ? <CircularProgress size={20} /> : 'Add'}
        </Button>
      </Box>

      {error && <Alert severity="error" action={query.error && <Button size="small" onClick={() => { setError(null); void query.refetch(); }}>Retry</Button>} onClose={writeError ? () => setError(null) : undefined} sx={{ mb: 2 }}>{error}</Alert>}
      {!rows && !error && !research.isError && (!data || !research.data) && <StatePanel kind="loading" title="Loading your watchlist" />}

      {rows?.length === 0 && (
        <StatePanel title={filter==='all'?'Build your watchlist':'No stocks in this view'} detail={filter==='all'?'Add holdings in Portfolio or follow NSE symbols here. For example, INFY, DIXON or CDSL.':'Choose another source to see your other stocks.'} />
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
            <TableBody>{rows.map((it,index) => <Row key={it.brokerOnly?'broker:'+it.symbol+':'+index:it.symbol} item={it} onRemove={remove} busy={busy||query.isError} />)}</TableBody>
          </Table>
        </FinancialTable>
      )}
    </Box>
  );
}
