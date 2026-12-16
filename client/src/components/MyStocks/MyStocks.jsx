import ScopedPage from '../Access/ScopedPage';
import { useState, useEffect } from 'react';
import {
  Box, Typography, TextField, Button, Alert, Chip, Table, TableHead, TableRow, TableCell,
  TableBody, IconButton, Collapse, CircularProgress,
} from '@mui/material';
import { Delete, ExpandMore, ExpandLess } from '@mui/icons-material';
import axios from 'axios';
import { usePrivateQuery, usePrivateScope } from '../../services/PrivateQueryProvider';
import { readAccountWatchlist,writeAccountWatchlist } from '../../services/accountWatchlist';
import { confirmPrivateWrite,invalidatePrivateFeatures } from '../../services/privateQuery';
import { track } from '../../services/usage';
import { PageHeader, PriceDisplay, PercentChange, StockIdentity, FinancialTable, StatePanel } from '../../design-system/components';

const API = __EQUITYSAAR_API_BASE__;

const TREND = {
  uptrend: ['Uptrend', 'success'], above_sma20: ['Above 20-day avg', 'default'],
  downtrend: ['Downtrend', 'error'], below_sma20: ['Below 20-day avg', 'warning'],
};
const MOMENTUM = {
  extreme_oversold: 'Very oversold', oversold: 'Oversold', building: 'Building',
  momentum: 'Strong momentum', strong: 'Very strong', overbought: 'Overbought',
};
const SIGNAL_COLOR = { positive: 'success', risk: 'error', neutral: 'default' };

function Row({ item, onRemove, busy }) {
  const [open, setOpen] = useState(false);
  if (item.pending) {
    return (
      <TableRow>
        <TableCell><b>{item.symbol}</b></TableCell>
        <TableCell colSpan={4}><Typography variant="body2" sx={{ color: "text.secondary" }}>{item.status === 'invalid' ? 'Symbol not found' : item.status === 'failed' ? 'Provider unavailable — retry later' : item.status === 'browser_pending' ? 'Saved in this browser · market data not available' : item.status === 'account_pending' ? 'Saved to your account · market data not available' : 'Waiting for data — will appear after the next update.'}</Typography></TableCell>
        <TableCell align="right"><IconButton aria-label={`Remove ${item.symbol}`} size="small" disabled={busy} onClick={() => onRemove(item.symbol)}><Delete fontSize="small" /></IconButton></TableCell>
      </TableRow>
    );
  }
  const [trendLabel, trendColor] = TREND[item.state?.trendBias] || ['—', 'default'];
  return (
    <>
      <TableRow hover>
        <TableCell><StockIdentity symbol={item.symbol} sector={item.sector} /></TableCell>
        <TableCell align="right"><PriceDisplay value={item.price} /></TableCell>
        <TableCell align="right"><PercentChange value={item.changePct} /></TableCell>
        <TableCell>
          <Chip size="small" label={trendLabel} color={trendColor} sx={{ mr: 0.5 }} />
          <Chip size="small" variant="outlined" label={MOMENTUM[item.state?.rsiZone] || '—'} />
        </TableCell>
        <TableCell><Typography variant="caption" sx={{ color: "text.secondary" }}>{item.candleDate ? `Close of ${item.candleDate}` : "Date unavailable"}</Typography>{(item.status === "failed" || item.status === "invalid") && <Chip size="small" color="warning" variant="outlined" label={item.status === "failed" ? "Cached · refresh failed" : "Symbol unavailable"} />}</TableCell>
        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
          <Button size="small" aria-expanded={open} endIcon={open ? <ExpandLess /> : <ExpandMore />} onClick={() => { if (!open) track('why_clicked', { symbol: item.symbol, page: 'my_stocks' }); setOpen(!open); }}>Why?</Button>
          <IconButton aria-label={`Remove ${item.symbol}`} size="small" disabled={busy} onClick={() => onRemove(item.symbol)}><Delete fontSize="small" /></IconButton>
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
              <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
                Source: {item.source}. Based on daily candles; not a buy/sell signal.
              </Typography>
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
}

export default function MyStocks({ verified = false,storageReady=false }) {
  return verified&&!storageReady ? <ScopedPage title="My Stocks" /> : <StocksView verified={verified} />;
}

function StocksView({verified}) {
  const scope = usePrivateScope();
  const profile = encodeURIComponent(scope.subject);
  const query = usePrivateQuery('watchlist', {}, async ({ signal,subject,mode }) => verified ? readAccountWatchlist(subject,signal,mode) :
    (await axios.get(`${API}/profiles/${profile}/watchlist`, { signal, timeout: 20000 })).data);
  const data = query.data ?? null;
  const [input, setInput] = useState('');
  const [writeError, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const error = writeError || (query.error && (query.error.response?.data?.error || 'Could not load your stocks'));

  useEffect(() => { if(!verified)track('my_stocks_opened'); }, [verified]);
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
      const next = verified ? await writeAccountWatchlist(scope,'add',{symbol:input.trim().toUpperCase()}) : (await axios.post(`${API}/profiles/${profile}/watchlist`, { symbol: input })).data;
      if (await confirmPrivateWrite(scope, 'watchlist', {}, next, ['today', 'morning-brief','research-observations'])) {
        setInput(''); if(!verified)track('stocks_added', { symbol: input.toUpperCase() });
        if (!verified && next.symbols?.length >= 5) track('watchlist_ready', { count: next.symbols.length });
      }
    } catch (err) { await reportWriteError(err,'Could not add that stock'); }
    finally { setBusy(false); }
  };

  const remove = async (symbol) => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const next = verified ? await writeAccountWatchlist(scope,'remove',{symbol,revision:data.items.find(row=>row.symbol===symbol)?.revision}) : (await axios.delete(`${API}/profiles/${profile}/watchlist/${encodeURIComponent(symbol)}`)).data;
      if (await confirmPrivateWrite(scope, 'watchlist', {}, next, ['today', 'morning-brief','research-observations']) && !verified) track('stocks_removed', { symbol });
    } catch (err) { await reportWriteError(err,'Could not remove that stock'); }
    finally { setBusy(false); }
  };

  return (
    <Box>
      <PageHeader title="My Stocks" description={`Your personal research watchlist.${data ? ` ${data.symbols.length} of ${data.cap} symbols used.` : ''}`} />

      <Box component="form" onSubmit={add} sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1, mb: 2 }}>
        <TextField size="small" label="Add NSE symbol (e.g. INFY)" value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())} slotProps={{ htmlInput: { maxLength: 20 } }} />
        <Button type="submit" variant="contained" disabled={busy || !input.trim() || (verified&&(!data||query.isError)) || (data && data.symbols.length >= data.cap)}>
          {busy ? <CircularProgress size={20} /> : 'Add'}
        </Button>
      </Box>

      {error && <Alert severity="error" action={query.error && <Button size="small" onClick={() => { setError(null); void query.refetch(); }}>Retry</Button>} onClose={writeError ? () => setError(null) : undefined} sx={{ mb: 2 }}>{error}</Alert>}
      {!data && !error && <StatePanel kind="loading" title="Loading your watchlist" />}

      {data && data.symbols.length === 0 && (
        <StatePanel title="Build your watchlist" detail="Add the NSE symbols you already own or follow. For example, INFY, DIXON or CDSL." />
      )}

      {data && data.symbols.length > 0 && (
        <FinancialTable>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Stock</TableCell><TableCell align="right">Price</TableCell>
                <TableCell align="right">Day</TableCell><TableCell>Where it stands</TableCell>
                <TableCell>As of</TableCell><TableCell />
              </TableRow>
            </TableHead>
            <TableBody>{data.items.map(it => <Row key={it.symbol} item={it} onRemove={remove} busy={busy||query.isError} />)}</TableBody>
          </Table>
        </FinancialTable>
      )}
    </Box>
  );
}
