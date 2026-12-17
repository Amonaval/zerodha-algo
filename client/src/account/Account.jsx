import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Divider, Paper, Stack, TextField, Typography } from '@mui/material';
import { accountApi } from './api';
import { APP_NAME } from '../design-system/brand';
import Workspace from './Workspace';

export default function Account({ api = accountApi, renderWorkspace = null, onVerified = null, onSignedOut = null, inline=false }) {
  const [attempt, retry] = useState(0);
  const [config, setConfig] = useState(null);
  const [workspaceSession, setWorkspaceSession] = useState(null);
  const acceptSession = useCallback(async result => {
    setWorkspaceSession(result.storageReady === true && typeof result.workspaceSession === 'string' ? result.workspaceSession : null);
    if (result.verified === true && onVerified) await onVerified();
  }, [onVerified]);
  const onSessionLost = useCallback(() => { setWorkspaceSession(null); setStatus('unavailable'); setNotice('Your account session changed. Sign in again.'); }, []);
  const [status, setStatus] = useState('loading');
  const [email, setEmail] = useState('');
  const [passwordEmail, setPasswordEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [registering,setRegistering]=useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [recovering,setRecovering]=useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const cfg = await api.config();
        if (!active) return;
        setConfig(cfg);
        if (!cfg.configured) { setStatus('disabled'); return; }
        try {
          const session = await api.session();
          if (active) { await acceptSession(session); if (active) setStatus(session.verified === true ? 'verified' : 'unavailable'); }
        } catch (error) {
          if (active) {setStatus(error.message === 'signed_out' ? 'entry' : 'unavailable');if(error.message!=='signed_out')setNotice(error.message==='identity_unavailable'?'The identity provider could not verify this session. Retry or sign out and sign in again.':error.message==='wrong_origin'?'Open the configured local application address consistently.':'The account service did not respond successfully. Check backend availability and retry.');}
        }
      } catch { if (active) setStatus('unavailable'); }
      if (active && new URLSearchParams(window.location.search).get('status') === 'failed') {
        setNotice('Google sign-in could not finish. Please try again.');
        window.history.replaceState(null, '', window.location.pathname);
      }
    }
    load();
    return () => { active = false; };
  }, [api, acceptSession, attempt]);

  const notifySessionChanged=()=>{if(renderWorkspace){try{localStorage.setItem('es.account.session.changed',crypto.randomUUID());}catch{/* focus revalidation remains active */}}};
  useEffect(()=>{
    if(!renderWorkspace)return;
    const changed=event=>{if(event.key==='es.account.session.changed')retry(n => n + 1);};
    window.addEventListener('storage',changed);
    return ()=>window.removeEventListener('storage',changed);
  },[renderWorkspace]);

  async function run(action) {
    if (busy) return;
    setBusy(true); setNotice('');
    try { await action(); }
    catch (error) { setNotice(error.message === 'signed_out' ? 'Sign-in failed. Check your credentials or ask the administrator to confirm your account.' : 'We could not complete that request. Check your connection or try again.'); }
    finally { setBusy(false); }
  }
  const emailAction = event => {
    event.preventDefault();
    run(async () => {
      if (!sent) {
        if(registering)await api.register(email);else await api.email(email);
        setSent(true);
        setNotice(registering?'Check your email for a verification code to finish creating your account.':'If this email is eligible, you will receive a sign-in code.');
      } else {
        const result = await api.verify(code);
        if (result.verified !== true) throw new Error('unverified');
        await acceptSession(result);
        notifySessionChanged();
        setStatus('verified'); setCode(''); setEmail(''); setSent(false); setRegistering(false);
      }
    });
  };
  const passwordAction = event => {
    event.preventDefault();
    run(async () => {
      try {
        const result = await api.password(passwordEmail, password);
        if (result.verified !== true) throw new Error('unverified');
        await acceptSession(result);
        notifySessionChanged();
        setStatus('verified'); setPasswordEmail(''); setEmail(''); setCode(''); setSent(false);
      } finally { setPassword(''); }
    });
  };
  const google = () => run(async () => {
    const result = await api.google();
    const redirect = new URL(result.redirect);
    if (redirect.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(redirect.hostname) ||
        redirect.username || redirect.password || redirect.port || redirect.pathname !== '/auth/v1/authorize') throw new Error('redirect rejected');
    window.location.assign(redirect.href);
  });
  const signOut = () => run(async () => {
    const result = await api.signOut();
    if (!result.signedOut) throw new Error('sign out failed');
    notifySessionChanged();
    onSignedOut?.();
    setWorkspaceSession(null); setStatus('entry'); setRegistering(false); setCode(''); setEmail(''); setSent(false); setPassword(''); setPasswordEmail('');
    setNotice(result.revoked ? 'Signed out.' : 'Local session ended. Provider revocation could not be confirmed.');
  });
  if (status === 'verified' && workspaceSession && !onVerified) {
    const workspace={api,session:workspaceSession,onSessionLost,onSignOut:signOut,signingOut:busy};
    return renderWorkspace?renderWorkspace(workspace):<Workspace key={workspaceSession} {...workspace}/>;
  }
  return (
    <Box sx={{ minHeight: inline?0:'100dvh', display: 'grid', placeItems: 'center', p: inline?0:{ xs: 2, md: 5 } }}>
      <Paper variant="outlined" sx={{ width: '100%', maxWidth: 960, overflow: 'hidden' }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
          <Stack spacing={3} sx={{ p: { xs: 3, sm: 5 }, bgcolor: 'background.default' }}>
            <Typography color="primary.main" fontWeight={700}>{APP_NAME.toUpperCase()}</Typography>
            <Typography variant="h1" component="p">Your stocks. Your daily briefing.</Typography>
            <Typography color="text.secondary">Research what you own, understand what changed, and make informed decisions at your own pace.</Typography>
            <Divider />
            <Stack spacing={1}>
              <Typography fontWeight={600}>{renderWorkspace||onVerified?'Secure account access':'Account access preview'}</Typography>
              <Typography variant="body2" color="text.secondary">{renderWorkspace||onVerified?'Sign in to the original EquitySaar dashboard. Your account data stays separate from local profiles. No broker is required.':'Watchlists, holdings and broker connection will become available only after account storage and isolation are verified.'}</Typography>
              <Chip label="Research only · No real trading" sx={{ alignSelf: 'flex-start' }} />
            </Stack>
          </Stack>
          <Stack spacing={2} sx={{ p: { xs: 3, sm: 5 }, justifyContent: 'center' }}>
            <Typography variant="h2" component="h1">{status === 'verified' ? 'Account verified' : 'Sign in to EquitySaar'}</Typography>
            {notice && <Alert severity="info">{notice}</Alert>}
            {status === 'loading' && <CircularProgress aria-label="Checking account access" size={28} />}
            {status === 'disabled' && <Alert severity="info">Account sign-in is not configured. No existing profile or data has been changed.</Alert>}
            {status === 'unavailable' && <><Alert severity="warning">Account verification is unavailable. Private features remain locked.</Alert><Button onClick={() => retry(n => n + 1)}>Retry</Button>{config?.configured && <Button onClick={signOut} disabled={busy}>Sign out</Button>}</>}
            {status === 'entry' && <>
              <Typography color="text.secondary">{config?.registration?'Sign in or create an account by verifying your email. No broker connection is required.':'Sign in to your verified account. New email registration is not enabled.'}</Typography>
              {config?.google && !recovering && <Button variant="outlined" onClick={google} disabled={busy}>Continue with Google</Button>}
              {config?.google && !recovering && (config?.email || config?.password) && <Divider>or</Divider>}
              {config?.password && !recovering && <Stack component="form" spacing={2} onSubmit={passwordAction}>
                <TextField label="Email address" type="email" autoComplete="username" required value={passwordEmail}
                  disabled={busy} onChange={event => setPasswordEmail(event.target.value)} />
                <TextField label="Password" type="password" autoComplete="current-password" required value={password}
                  disabled={busy} onChange={event => setPassword(event.target.value)} />
                <Button type="submit" variant="contained" disabled={busy || !passwordEmail || !password}>Sign in</Button>
              </Stack>}
              {config?.recovery && !recovering && <Button disabled={busy} onClick={()=>{setRecovering(true);setNotice('');}}>Forgot password?</Button>}
              {config?.recovery && recovering && <Stack component="form" spacing={2} onSubmit={event=>{
                event.preventDefault();run(async()=>{await api.recover(passwordEmail);setNotice('If the account is eligible, a reset link will arrive by email. Open it in this same browser within ten minutes.');});
              }}>
                <TextField label="Recovery email address" type="email" required value={passwordEmail} disabled={busy} onChange={event=>setPasswordEmail(event.target.value)} />
                <Button type="submit" variant="contained" disabled={busy||!passwordEmail}>Send reset link</Button>
                <Button disabled={busy} onClick={()=>{setRecovering(false);setNotice('');}}>Back to sign in</Button>
              </Stack>}
              {config?.password && config?.email && !recovering && <Divider>or use an email code</Divider>}
              {config?.registration&&!sent&&!recovering&&<Button onClick={()=>{setRegistering(v=>!v);setCode('');setNotice('');}} disabled={busy}>{registering?'Use existing account':'Create account with email'}</Button>}
              {config?.email && !recovering && <Stack component="form" spacing={2} onSubmit={emailAction}>
                <TextField label={config?.password ? "Email address for code" : "Email address"} type="email" autoComplete="email" required value={email}
                  disabled={sent || busy} onChange={event => setEmail(event.target.value)} />
                {sent && <TextField label="Sign-in code" required value={code} onChange={event => setCode(event.target.value)}
                  slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 10, pattern: '[0-9]{6,10}' } }} />}
                <Button type="submit" variant="contained" disabled={busy || !email || (sent && !/^\d{6,10}$/.test(code))}>{sent?'Verify code':registering?'Send verification code':'Send sign-in code'}</Button>
                {sent && <Button disabled={busy} onClick={() => { setSent(false); setCode(''); setNotice(''); }}>Use another email or request a new code</Button>}
              </Stack>}
              {!config?.google && !config?.email && !config?.password && <Alert severity="info">No sign-in methods are enabled.</Alert>}
            </>}
            {status === 'verified' && <>
              <Alert severity="success">Your account has been verified.</Alert>
              <Typography color="text.secondary">Your workspace is not ready yet. Portfolio, watchlist and broker data are intentionally unavailable in this preview.</Typography>
              <Button variant="outlined" onClick={signOut} disabled={busy}>Sign out</Button>
            </>}
          </Stack>
        </Box>
      </Paper>
    </Box>
  );
}
