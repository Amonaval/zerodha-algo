import { useState } from 'react';
import { Box, Paper, Typography, TextField, Button, Alert, Chip} from '@mui/material';
import Delete from '@mui/icons-material/Delete';
import Edit from '@mui/icons-material/Edit';

import { usePrivateQuery, usePrivateScope } from '../../services/PrivateQueryProvider';
import { readScopedHoldings,writeScopedHolding } from '../../services/scopedHoldings';
import { confirmPrivateWrite,invalidatePrivateFeatures } from '../../services/privateQuery';

// Add / edit / remove the stocks you own. Saving an existing symbol replaces its row.
export default function HoldingsEditor() {
  const scope = usePrivateScope();
  const query=usePrivateQuery('holdings',{},({subject,signal,mode})=>readScopedHoldings(subject,signal,mode));
  const holdings = query.data;
  const [form, setForm] = useState({ symbol: '', qty: '', avgPrice: '' });
  const [pendingRemoval,setPendingRemoval]=useState(null);
  const [writeError, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const error = writeError || (query.error && (query.error.response?.data?.message || 'Could not load holdings'));

  const reportError=async(err,message)=>{
    if(['conflict','saved_refresh_failed'].includes(err.message)){
      setError(err.message==='conflict'?'Holding changed. Refresh and edit again.':'Change saved, but refresh failed. Retry before editing.');
      await invalidatePrivateFeatures(scope,['holdings','portfolio','research-observations']);
    }else setError(err.response?.data?.message||message);
  };
  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const current=holdings.find(row=>row.symbol===form.symbol);
      if(form.revision&&current?.revision!==form.revision)throw Error('conflict');
      const next=await writeScopedHolding(scope,current?'update':'add',{symbol:form.symbol,quantity:form.qty,avgPrice:form.avgPrice,...(current?{revision:current.revision}:{})});
      if(await confirmPrivateWrite(scope,'holdings',{},next,['portfolio','today','research-observations']))setForm({symbol:'',qty:'',avgPrice:''});
    } catch (err) { await reportError(err,'Could not save holding'); }
    finally { setBusy(false); }
  };

  const remove = async ({symbol,revision}) => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const next=await writeScopedHolding(scope,'remove',{symbol,revision});
      await confirmPrivateWrite(scope,'holdings',{},next,['portfolio','today','research-observations']);
      if(form.symbol===symbol)setForm({symbol:'',qty:'',avgPrice:''});
    } catch (err) { await reportError(err,'Could not remove holding'); }
    finally { setBusy(false); setPendingRemoval(null); }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'symbol' ? e.target.value.toUpperCase() : e.target.value });
  const valid = form.symbol && Number(form.qty) > 0 && Number(form.avgPrice) > 0;

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: "bold" }} gutterBottom>My holdings</Typography>
      <Box component="form" onSubmit={save} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
        <TextField size="small" label="NSE symbol" disabled={!!form.revision} value={form.symbol} onChange={set('symbol')} slotProps={{ htmlInput: { maxLength: 20 } }} />
        <TextField size="small" label="Quantity" type="number" value={form.qty} onChange={set('qty')} slotProps={{ htmlInput: { min: form.qty.includes(".") ? 0.0001 : 1, step: form.qty.includes(".") ? 0.0001 : 1 } }} sx={{ width: 120 }} />
        <TextField size="small" label="Avg buy price (₹)" type="number" value={form.avgPrice} onChange={set('avgPrice')} slotProps={{ htmlInput: { min: 0, step: 'any' } }} sx={{ width: 160 }} />
        <Button type="submit" variant="contained" disabled={busy || !valid || (!holdings||query.isError)}>Add / update</Button>
        {form.revision&&<Button disabled={busy} onClick={()=>setForm({symbol:'',qty:'',avgPrice:''})}>Cancel edit</Button>}
      </Box>
      {pendingRemoval&&<Alert severity="warning" sx={{mb:2}}>
        Remove {pendingRemoval.symbol} from saved holdings? Your watchlist and Zerodha holdings will stay unchanged.
        <Box><Button color="error" disabled={busy} onClick={()=>remove(pendingRemoval)}>Confirm remove</Button>
        <Button disabled={busy} onClick={()=>setPendingRemoval(null)}>Cancel</Button></Box>
      </Alert>}
      {error && <Alert severity="error" action={query.error && <Button size="small" onClick={() => { setError(''); void query.refetch(); }}>Retry</Button>} onClose={writeError ? () => setError('') : undefined} sx={{ mb: 1 }}>{error}</Alert>}
      {holdings === undefined ? <Typography variant="body2" sx={{ color: 'text.secondary' }}>{query.isFetching ? 'Loading holdings…' : 'Holdings unavailable.'}</Typography> : holdings.length === 0
        ? <Typography variant="body2" sx={{ color: "text.secondary" }}>No holdings yet.</Typography>
        : holdings.map(h => (
          <Chip key={h.symbol} sx={{ mr: 1, mb: 1 }} label={`${h.symbol} · ${h.quantity??h.qty} @ ₹${h.avgPrice}`}
            onClick={() => setForm({ symbol: h.symbol, revision:h.revision, qty: String(h.quantity??h.qty), avgPrice: String(h.avgPrice) })}
            disabled={busy||query.isError} onDelete={() => setPendingRemoval(h)} deleteIcon={<Delete />} icon={<Edit />} />
        ))}
      <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>Click a holding to edit it, or its delete icon to remove the saved record. Broker holdings are unaffected.</Typography>
    </Paper>
  );
}
