import { useState, useEffect, useCallback } from 'react';
import {
  Box, Paper, Typography, Grid, Button, Table, TableHead, TableRow, TableCell, TableBody,
  IconButton, Tooltip, Alert, Dialog, DialogTitle, DialogContent, DialogActions, TextField,
} from '@mui/material';
import Add from '@mui/icons-material/Add';
import Edit from '@mui/icons-material/Edit';
import Delete from '@mui/icons-material/Delete';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import apiService from '../../services/api.service';
import { getActiveProfile } from '../../services/activeProfile';

const inr = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
const pnlColor = (n) => (n == null || n === 0 ? 'text.primary' : n > 0 ? 'success.main' : 'error.main');

function Stat({ label, value, color, sub }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, height: '100%' }}>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>{label}</Typography>
      <Typography variant="h6" sx={{ color: color || 'text.primary' }}>{value}</Typography>
      {sub && <Typography variant="caption" sx={{ color: "text.secondary" }}>{sub}</Typography>}
    </Paper>
  );
}

/** Virtual-money summary + open positions. `refreshKey` changes → reload. */
export function PaperPortfolioPanel({ refreshKey, onNew, onClose, onEdit, onDelete }) {
  const profile = getActiveProfile();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiService.get(`/paper/portfolio?profile=${profile}`);
      setData(res.data.data); setError('');
    } catch (e) { setError(e.response?.data?.message || 'Could not load paper portfolio'); }
  }, [profile]);

  useEffect(() => { load(); }, [load, refreshKey]);

  return (
    <Paper sx={{ p: 2, mb: 3 }}>
      <Box sx={{ display: "flex", alignItems: "center", mb: 1.5, gap: 1, flexWrap: "wrap" }}>
        <Typography variant="h6" sx={{ flexGrow: 1 }}>Paper portfolio (virtual money)</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={onNew}>New paper trade</Button>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
      {data && (
        <>
          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            <Grid size={{ xs: 6, md: 2.4 }}><Stat label="Virtual capital" value={inr(data.capital)} /></Grid>
            <Grid size={{ xs: 6, md: 2.4 }}><Stat label="Cash available" value={inr(data.cash)} /></Grid>
            <Grid size={{ xs: 6, md: 2.4 }}><Stat label="Invested (at cost)" value={inr(data.invested)} /></Grid>
            <Grid size={{ xs: 6, md: 2.4 }}>
              <Stat label="Open P&L" value={inr(data.unrealizedPnl)} color={pnlColor(data.unrealizedPnl)}
                sub={`Realised: ${inr(data.realizedPnl)}`} />
            </Grid>
            <Grid size={{ xs: 12, md: 2.4 }}>
              <Stat label="Total value" value={inr(data.totalValue)} color={pnlColor(data.returnPct)}
                sub={data.returnPct==null?'Incomplete marks':`${data.returnPct >= 0 ? '+' : ''}${data.returnPct}% overall`} />
            </Grid>
          </Grid>

          {data.positions.length === 0 ? (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              No open paper positions. Click “New paper trade” to buy a stock with virtual money.
            </Typography>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Stock</TableCell><TableCell align="right">Qty</TableCell>
                  <TableCell align="right">Avg cost</TableCell><TableCell align="right">Price now</TableCell>
                  <TableCell align="right">P&amp;L</TableCell><TableCell align="right">SL / Target</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {data.positions.map(p => (
                  <TableRow key={p.id} hover>
                    <TableCell><b>{p.symbol}</b>{p.sector && <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>{p.sector}</Typography>}</TableCell>
                    <TableCell align="right">{p.qty}</TableCell>
                    <TableCell align="right">{inr(p.entryPrice)}</TableCell>
                    <TableCell align="right">{inr(p.currentPrice)}</TableCell>
                    <TableCell align="right" sx={{ color: pnlColor(p.pnl) }}>
                      {inr(p.pnl)}{p.pnlPct != null && <Typography variant="caption" sx={{ display: "block" }}>{p.pnlPct}%</Typography>}
                    </TableCell>
                    <TableCell align="right">{p.stopLoss ?? '—'} / {p.target ?? '—'}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title="Sell / close position"><IconButton size="small" onClick={() => onClose(p.id)}><CheckCircleOutlineOutlined fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title="Edit"><IconButton size="small" onClick={() => onEdit(p.id)}><Edit fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title="Delete (undo this trade)"><IconButton size="small" onClick={() => onDelete(p.id)}><Delete fontSize="small" /></IconButton></Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
            Practice only — no real money. Prices are daily-data, about 15 minutes delayed. Brokerage, taxes and slippage are not modelled. Long (buy-then-sell) trades only.
          </Typography>
        </>
      )}
    </Paper>
  );
}

/**
 * state: { mode: 'new' | 'edit' | 'close', trade?: existing trade }
 * Calls onDone() after a successful save.
 */
export function PaperTradeDialog({ state, onDone, onCancel }) {
  const profile = getActiveProfile();
  const t = state?.trade;
  const [f, setF] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setError('');
    setF(state?.mode === 'edit' && t ? {
      qty: t.quantity, entryPrice: t.entryPrice, exitPrice: t.exitPrice ?? '',
      stopLoss: t.stopLoss ?? '', target: t.target ?? '', notes: t.notes || '',
    } : {});
  }, [state, t]);

  if (!state) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const completed = t?.status === 'COMPLETE';

  const submit = async () => {
    setBusy(true); setError('');
    try {
      if (state.mode === 'new') {
        await apiService.post('/paper/trades', { profile, symbol: f.symbol, qty: f.qty, price: f.price, stopLoss: f.stopLoss, target: f.target, notes: f.notes });
      } else if (state.mode === 'close') {
        await apiService.post(`/paper/trades/${t._id}/close`, { profile, exitPrice: f.exitPrice });
      } else {
        const body = { profile, qty: f.qty, entryPrice: f.entryPrice, stopLoss: f.stopLoss, target: f.target, notes: f.notes };
        if (completed) body.exitPrice = f.exitPrice;
        await apiService.put(`/paper/trades/${t._id}`, body);
      }
      onDone();
    } catch (e) { setError(e.response?.data?.message || 'Could not save'); }
    setBusy(false);
  };

  const title = state.mode === 'new' ? 'New paper trade (buy)' : state.mode === 'close' ? `Sell ${t?.tradingSymbol}` : `Edit ${t?.tradingSymbol}`;
  const field = (k, label, extra = {}) => (
    <TextField size="small" fullWidth margin="dense" label={label} value={f[k] ?? ''} onChange={set(k)} {...extra} />
  );

  return (
    <Dialog open onClose={onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
        {state.mode === 'new' && <>
          {field('symbol', 'NSE symbol (e.g. INFY)', { onChange: (e) => setF({ ...f, symbol: e.target.value.toUpperCase() }), autoFocus: true })}
          {field('qty', 'Quantity', { type: 'number' })}
          {field('price', 'Price (leave blank for current market price)', { type: 'number' })}
          {field('stopLoss', 'Stop loss (optional)', { type: 'number' })}
          {field('target', 'Target (optional)', { type: 'number' })}
          {field('notes', 'Why are you taking this trade? (optional)', { multiline: true, minRows: 2 })}
        </>}
        {state.mode === 'close' && <>
          <Typography variant="body2" sx={{ mb: 1 }}>{t?.quantity} shares bought at {inr(t?.entryPrice)}.</Typography>
          {field('exitPrice', 'Sell price (leave blank for current market price)', { type: 'number', autoFocus: true })}
        </>}
        {state.mode === 'edit' && <>
          {field('qty', 'Quantity', { type: 'number' })}
          {field('entryPrice', 'Entry price', { type: 'number' })}
          {completed && field('exitPrice', 'Exit price', { type: 'number' })}
          {!completed && field('stopLoss', 'Stop loss', { type: 'number' })}
          {!completed && field('target', 'Target', { type: 'number' })}
          {field('notes', 'Notes', { multiline: true, minRows: 2 })}
        </>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={busy}>
          {state.mode === 'close' ? 'Sell' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
