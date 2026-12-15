import { useEffect, useState } from 'react';
import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import apiService from '../../services/api.service';
export const readDisplayRefresh = () => {
  const seconds = Number(localStorage.getItem('algox.displayRefresh') || 0);
  return [0,30,60,300].includes(seconds) ? seconds : 0;
};
export default function MarketDataSettings() {
  const [refresh,setRefresh] = useState(readDisplayRefresh);
  const [policy,setPolicy] = useState(null);
  const [editable,setEditable] = useState(false);
  const [quote,setQuote] = useState(null);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const load = () => apiService.get('/market-policy').then(r => {
    setPolicy(r.data.data); setEditable(r.data.editable); setQuote(r.data.quote);
  }).catch(() => setMessage('Could not read server settings.'));
  useEffect(() => { load(); }, []);
  const save = async () => {
    setBusy(true);
    try { await apiService.put('/market-policy',policy); setMessage('Server policy saved.'); await load(); }
    catch { setMessage('Could not save server policy.'); }
    finally { setBusy(false); }
  };
  return <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
    <Typography variant="h6">Market data preferences</Typography>
    <Stack spacing={2} sx={{ mt: 2 }}>
      <TextField select label="Heatmap display refresh" value={refresh} onChange={e => { const v=Number(e.target.value); localStorage.setItem('algox.displayRefresh', String(v)); setRefresh(v); }}>
        {[0,300,60,30].map(v => <MenuItem value={v} key={v}>{v===0?'Manual only':v===300?'Every 5 minutes':v===60?'Every minute':'Every 30 seconds'}</MenuItem>)}
      </TextField>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>Display refresh reads the server cache. It does not change the broker polling rate.</Typography>
      {policy && <Box>
        <Typography variant="subtitle2">Server polling policy {editable?'(owner)':'(read-only)'}</Typography>
        <FormControlLabel control={<Checkbox disabled={!editable} checked={policy.radar} onChange={e=>setPolicy({...policy,radar:e.target.checked})}/>} label="Background radar" />
        <FormControlLabel control={<Checkbox disabled={!editable} checked={policy.alerts} onChange={e=>setPolicy({...policy,alerts:e.target.checked})}/>} label="Background alert evaluation" />
        <TextField fullWidth select disabled={!editable} label="Background interval" value={policy.intervalSeconds} onChange={e=>setPolicy({...policy,intervalSeconds:Number(e.target.value)})}>{[30,60,300].map(v=><MenuItem key={v} value={v}>{v} seconds</MenuItem>)}</TextField>
        {editable && <Button variant="contained" disabled={busy} onClick={save} sx={{ mt: 1 }}>Save server policy</Button>}
        {!editable && <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>Server changes require the configured owner profile and its sign-in token.</Typography>}
      </Box>}
      {quote && <Typography variant="caption">Session quote requests: {quote.requests} · cache hits: {quote.cacheHits} · failures: {quote.failures}{quote.coolingDown?' · cooling down':''}</Typography>}
      {message && <Alert severity="info">{message}</Alert>}
    </Stack>
  </Paper>;
}
