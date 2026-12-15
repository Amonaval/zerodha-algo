import { useState, useEffect, useCallback } from 'react';
import { Box, Paper, Typography, TextField, Button, Alert, Chip} from '@mui/material';
import { Delete, Edit } from '@mui/icons-material';
import apiService from '../../services/api.service';
import { getActiveProfile } from '../../services/activeProfile';

// Add / edit / remove the stocks you own. Saving an existing symbol replaces its row.
export default function HoldingsEditor({ onChange }) {
  const profile = getActiveProfile();
  const [holdings, setHoldings] = useState([]);
  const [form, setForm] = useState({ symbol: '', qty: '', avgPrice: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setHoldings((await apiService.get(`/portfolio/holdings?profile=${profile}`)).data.holdings || []); }
    catch (e) { setError(e.response?.data?.message || 'Could not load holdings'); }
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await apiService.post('/portfolio/holdings', {
        profile, symbol: form.symbol, qty: Number(form.qty), avgPrice: Number(form.avgPrice),
      });
      setHoldings(res.data.holdings);
      setForm({ symbol: '', qty: '', avgPrice: '' });
      onChange && onChange();
    } catch (err) { setError(err.response?.data?.message || 'Could not save holding'); }
    setBusy(false);
  };

  const remove = async (symbol) => {
    try {
      const res = await apiService.delete(`/portfolio/holdings/${symbol}?profile=${profile}`);
      setHoldings(res.data.holdings);
      onChange && onChange();
    } catch (err) { setError(err.response?.data?.message || 'Could not remove holding'); }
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
      {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 1 }}>{error}</Alert>}
      {holdings.length === 0
        ? <Typography variant="body2" sx={{ color: "text.secondary" }}>No holdings yet.</Typography>
        : holdings.map(h => (
          <Chip key={h.symbol} sx={{ mr: 1, mb: 1 }} label={`${h.symbol} · ${h.qty} @ ₹${h.avgPrice}`}
            onClick={() => setForm({ symbol: h.symbol, qty: String(h.qty), avgPrice: String(h.avgPrice) })}
            onDelete={() => remove(h.symbol)} deleteIcon={<Delete />} icon={<Edit />} />
        ))}
      <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>Click a holding to edit it.</Typography>
    </Paper>
  );
}
