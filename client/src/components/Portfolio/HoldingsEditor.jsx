import { useState } from 'react';
import { Box, Paper, Typography, TextField, Button, Alert, Chip} from '@mui/material';
import { Delete, Edit } from '@mui/icons-material';
import apiService from '../../services/api.service';
import { usePrivateQuery, usePrivateScope } from '../../services/PrivateQueryProvider';
import { confirmPrivateWrite } from '../../services/privateQuery';

// Add / edit / remove the stocks you own. Saving an existing symbol replaces its row.
export default function HoldingsEditor() {
  const scope = usePrivateScope();
  const profile = scope.subject;
  const query = usePrivateQuery('holdings', {}, async ({ signal, subject }) => {
    const res = await apiService.get('/portfolio/holdings', { profile: subject }, { signal, timeout: 20000 });
    if (!Array.isArray(res.data?.holdings)) throw new Error('Holdings response unavailable');
    return res.data.holdings;
  });
  const holdings = query.data;
  const [form, setForm] = useState({ symbol: '', qty: '', avgPrice: '' });
  const [writeError, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const error = writeError || (query.error && (query.error.response?.data?.message || 'Could not load holdings'));

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const res = await apiService.post('/portfolio/holdings', {
        profile, symbol: form.symbol, qty: Number(form.qty), avgPrice: Number(form.avgPrice),
      });
      if (!Array.isArray(res.data?.holdings)) throw new Error('Holdings response unavailable');
      if (await confirmPrivateWrite(scope, 'holdings', {}, res.data.holdings, ['portfolio', 'today', 'morning-brief'])) {
        setForm({ symbol: '', qty: '', avgPrice: '' });
      }
    } catch (err) { setError(err.response?.data?.message || 'Could not save holding'); }
    finally { setBusy(false); }
  };

  const remove = async (symbol) => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const res = await apiService.delete(`/portfolio/holdings/${encodeURIComponent(symbol)}?profile=${encodeURIComponent(profile)}`);
      if (!Array.isArray(res.data?.holdings)) throw new Error('Holdings response unavailable');
      await confirmPrivateWrite(scope, 'holdings', {}, res.data.holdings, ['portfolio', 'today', 'morning-brief']);
    } catch (err) { setError(err.response?.data?.message || 'Could not remove holding'); }
    finally { setBusy(false); }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'symbol' ? e.target.value.toUpperCase() : e.target.value });
  const valid = form.symbol && Number(form.qty) > 0 && Number(form.avgPrice) > 0;

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: "bold" }} gutterBottom>My holdings</Typography>
      <Box component="form" onSubmit={save} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
        <TextField size="small" label="NSE symbol" value={form.symbol} onChange={set('symbol')} slotProps={{ htmlInput: { maxLength: 20 } }} />
        <TextField size="small" label="Quantity" type="number" value={form.qty} onChange={set('qty')} slotProps={{ htmlInput: { min: 1, step: 1 } }} sx={{ width: 120 }} />
        <TextField size="small" label="Avg buy price (₹)" type="number" value={form.avgPrice} onChange={set('avgPrice')} slotProps={{ htmlInput: { min: 0, step: 'any' } }} sx={{ width: 160 }} />
        <Button type="submit" variant="contained" disabled={busy || !valid}>Add / update</Button>
      </Box>
      {error && <Alert severity="error" action={query.error && <Button size="small" onClick={() => { setError(''); void query.refetch(); }}>Retry</Button>} onClose={writeError ? () => setError('') : undefined} sx={{ mb: 1 }}>{error}</Alert>}
      {holdings === undefined ? <Typography variant="body2" sx={{ color: 'text.secondary' }}>{query.isFetching ? 'Loading holdings…' : 'Holdings unavailable.'}</Typography> : holdings.length === 0
        ? <Typography variant="body2" sx={{ color: "text.secondary" }}>No holdings yet.</Typography>
        : holdings.map(h => (
          <Chip key={h.symbol} sx={{ mr: 1, mb: 1 }} label={`${h.symbol} · ${h.qty} @ ₹${h.avgPrice}`}
            onClick={() => setForm({ symbol: h.symbol, qty: String(h.qty), avgPrice: String(h.avgPrice) })}
            disabled={busy} onDelete={() => remove(h.symbol)} deleteIcon={<Delete />} icon={<Edit />} />
        ))}
      <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>Click a holding to edit it.</Typography>
    </Paper>
  );
}
