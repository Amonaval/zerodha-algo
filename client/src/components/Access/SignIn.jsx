import {refreshIdentity} from '../../services/lifecycle';
import { Link } from 'react-router';
import { useEffect, useState } from 'react';
import axios from 'axios';
import { Box, Button, Checkbox, FormControlLabel, Paper, TextField, Typography, Alert } from '@mui/material';
import { APP_NAME, APP_TAGLINE } from '../../design-system/brand';
import { setActiveProfile } from '../../services/activeProfile';
import BrowserProfiles from './BrowserProfiles';
import SamplePlayground from './SamplePlayground';

const BASE = __EQUITYSAAR_API_BASE__;

/**
 * Name + invite code sign-up / sign-in (trusted-tester scope, no password).
 * New names create a profile; existing profiles require their original browser token.
 */
export default function SignIn({ onDone, inline = false }) {
  const [name, setName] = useState('');
  const [browser,setBrowser]=useState(false);
  const [code, setCode] = useState('');
  const [sample, setSample] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cfg, setCfg] = useState({ needsCode: true, signupEnabled: true, guestEnabled: true });

  useEffect(() => {
    axios.get(`${BASE}/access/config`, { timeout: 8000 }).then(r => setCfg(r.data.data)).catch(() => setError('Cannot reach the server. Is the backend running?'));
  }, []);

  const guest = async () => {
    setBusy(true); setError(null);
    try {
      const { data } = await axios.post(`${BASE}/access/guest`);
      setActiveProfile(data.data.name, data.data.token);
      onDone ? onDone(data.data) : refreshIdentity('/');
    } catch (err) { setError(err.response?.data?.message || 'Could not reach the server.'); }
    setBusy(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const { data } = await axios.post(`${BASE}/access/signup`, { name, inviteCode: code, sampleWatchlist: sample });
      setActiveProfile(data.data.name, data.data.token);
      onDone ? onDone(data.data) : refreshIdentity('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not reach the server.');
    }
    setBusy(false);
  };

  const needsCodeText = cfg.needsCode ? ' and invite code' : '';
  const form = (
    <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="caption" sx={{ color: "primary.main", fontWeight: 700 }}>{APP_NAME.toUpperCase()} / INVESTMENT INTELLIGENCE</Typography>
      <Typography variant="h4" component="h1">{APP_TAGLINE}</Typography>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        Sign in with your name{needsCodeText}{cfg.guestEnabled ? ', or explore as a guest' : ''}.
        An invite creates a new profile. Existing profiles require their original browser session; verified accounts support sign-in across devices.
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField label="Your name" value={name} onChange={e => setName(e.target.value)} size="small" required
        helperText="Letters, numbers, - or _ (2–30 characters)" />
      {cfg.needsCode && <TextField label="Invite code" value={code} onChange={e => setCode(e.target.value)} size="small" required type="password" />}
      <FormControlLabel control={<Checkbox checked={sample} onChange={e => setSample(e.target.checked)} />}
        label="Start with a sample watchlist (new accounts)" />
      <Button type="submit" variant="contained" disabled={busy || !name.trim() || (cfg.needsCode && !code) || !cfg.signupEnabled}>{busy ? "Please wait…" : "Continue"}</Button>
      {cfg.guestEnabled && (
        <Button variant="outlined" onClick={guest} disabled={busy}>Just let me explore (guest, no sign-up)</Button>
      )}
      {!inline&&<Button onClick={()=>setBrowser(v=>!v)}>{browser?'Hide browser profiles':'Use browser profiles'}</Button>}
      {!inline&&<Button component={Link} to="/account" variant="text" disabled={busy}>Sign in or create a verified account</Button>}
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        Market intelligence for research. Not investment advice. No real money is traded.
      </Typography>
    </Box>
  );
  if (inline) return form;
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 4 }, maxWidth: 440, width: '100%' }}>{form}{browser&&<BrowserProfiles />}<SamplePlayground/></Paper>
    </Box>
  );
}
