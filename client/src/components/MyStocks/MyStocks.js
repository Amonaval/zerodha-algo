import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, TextField, Button, Alert, Chip, Table, TableHead, TableRow, TableCell,
  TableBody, IconButton, Collapse, CircularProgress, Paper,
} from '@mui/material';
import { Delete, ExpandMore, ExpandLess } from '@mui/icons-material';
import axios from 'axios';
import { getActiveProfile } from '../../services/activeProfile';
import { track } from '../../services/usage';

const API = process.env.REACT_APP_API_URL ?? (process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:5000/api');

const TREND = {
  uptrend: ['Uptrend', 'success'], above_sma20: ['Above 20-day avg', 'default'],
  downtrend: ['Downtrend', 'error'], below_sma20: ['Below 20-day avg', 'warning'],
};
const MOMENTUM = {
  extreme_oversold: 'Very oversold', oversold: 'Oversold', building: 'Building',
  momentum: 'Strong momentum', strong: 'Very strong', overbought: 'Overbought',
};
const SIGNAL_COLOR = { positive: 'success', risk: 'error', neutral: 'default' };

function Row({ item, onRemove }) {
  const [open, setOpen] = useState(false);
  if (item.pending) {
    return (
      <TableRow>
        <TableCell><b>{item.symbol}</b></TableCell>
        <TableCell colSpan={4}><Typography variant="body2" color="text.secondary">Waiting for data — will appear after the next update.</Typography></TableCell>
        <TableCell align="right"><IconButton size="small" onClick={() => onRemove(item.symbol)}><Delete fontSize="small" /></IconButton></TableCell>
      </TableRow>
    );
  }
  const [trendLabel, trendColor] = TREND[item.state?.trendBias] || ['—', 'default'];
  return (
    <>
      <TableRow hover>
        <TableCell><b>{item.symbol}</b>{item.sector && <Typography variant="caption" display="block" color="text.secondary">{item.sector}</Typography>}</TableCell>
        <TableCell align="right">₹{item.price?.toLocaleString('en-IN')}</TableCell>
        <TableCell align="right" sx={{ color: item.changePct >= 0 ? 'success.main' : 'error.main' }}>
          {item.changePct >= 0 ? '+' : ''}{item.changePct}%
        </TableCell>
        <TableCell>
          <Chip size="small" label={trendLabel} color={trendColor} sx={{ mr: 0.5 }} />
          <Chip size="small" variant="outlined" label={MOMENTUM[item.state?.rsiZone] || '—'} />
        </TableCell>
        <TableCell><Typography variant="caption" color="text.secondary">Close of {item.candleDate}</Typography></TableCell>
        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
          <Button size="small" endIcon={open ? <ExpandLess /> : <ExpandMore />} onClick={() => { if (!open) track('why_clicked', { symbol: item.symbol, page: 'my_stocks' }); setOpen(!open); }}>Why?</Button>
          <IconButton size="small" onClick={() => onRemove(item.symbol)}><Delete fontSize="small" /></IconButton>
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
                  <Typography variant="caption" color="text.secondary">{s.detail}</Typography>
                </Box>
              ))}
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                Source: {item.source}. Based on daily candles; not a buy/sell signal.
              </Typography>
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
}

export default function MyStocks() {
  const profile = getActiveProfile();
  const [data, setData] = useState(null);
  const [input, setInput] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setData((await axios.get(`${API}/profiles/${profile}/watchlist`)).data); }
    catch (e) { setError(e.response?.data?.error || 'Could not load your stocks'); }
  }, [profile]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { track('my_stocks_opened'); }, []);

  const add = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    setBusy(true); setError(null);
    try { setData((await axios.post(`${API}/profiles/${profile}/watchlist`, { symbol: input })).data); setInput(''); track('stocks_added', { symbol: input.toUpperCase() }); }
    catch (err) { setError(err.response?.data?.error || 'Could not add that stock'); }
    setBusy(false);
  };

  const remove = async (symbol) => {
    try { setData((await axios.delete(`${API}/profiles/${profile}/watchlist/${symbol}`)).data); track('stocks_removed', { symbol }); }
    catch (err) { setError(err.response?.data?.error || 'Could not remove that stock'); }
  };

  return (
    <Box>
      <Typography variant="h5" gutterBottom>My Stocks</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        The stocks you follow, with where each one stands today.
        {data && ` ${data.symbols.length} of ${data.cap} used.`}
      </Typography>

      <Box component="form" onSubmit={add} sx={{ display: 'flex', gap: 1, mb: 2 }}>
        <TextField size="small" label="Add NSE symbol (e.g. INFY)" value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())} inputProps={{ maxLength: 20 }} />
        <Button type="submit" variant="contained" disabled={busy || !input.trim()}>
          {busy ? <CircularProgress size={20} /> : 'Add'}
        </Button>
      </Box>

      {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}
      {!data && !error && <CircularProgress />}

      {data && data.symbols.length === 0 && (
        <Alert severity="info">Add the stocks you follow — try INFY, DIXON or CDSL.</Alert>
      )}

      {data && data.symbols.length > 0 && (
        <Paper variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Stock</TableCell><TableCell align="right">Price</TableCell>
                <TableCell align="right">Day</TableCell><TableCell>Where it stands</TableCell>
                <TableCell>As of</TableCell><TableCell />
              </TableRow>
            </TableHead>
            <TableBody>{data.items.map(it => <Row key={it.symbol} item={it} onRemove={remove} />)}</TableBody>
          </Table>
        </Paper>
      )}
    </Box>
  );
}
