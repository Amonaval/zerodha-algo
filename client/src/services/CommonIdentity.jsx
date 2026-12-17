import { useLocation, useNavigate } from 'react-router';
import { refreshIdentity } from './lifecycle';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Container, CssBaseline, ThemeProvider } from '@mui/material';
import { accountApi } from '../account/api';
import Account from '../account/Account';
import ResetPassword from '../account/ResetPassword';
import { createAlgoTheme } from '../design-system/theme';
import { StatePanel } from '../design-system/components';
import { invalidateActiveRequests } from './activeProfile';
import { selectedBrowserProfile,readBrowserProfile,BROWSER_SELECTION } from './browserWorkspace';
import socketService from './socket.service';
import {isSampleProfile} from './sampleProfiles';
import { IDENTITY_MARKER, hasAccountMarker, markAccountTransition, recordVerifiedSession, allowLocalEntry } from './identityMarker';

// Only the server's verified identity response authorizes account mode.
// A local marker can prohibit fallback but cannot establish a verified identity.
async function browserIdentity(){
  const id=selectedBrowserProfile();
  if(!id)return {kind:'local'};
  try{const profile=await readBrowserProfile(id);return {kind:'browser',profileId:id,profileName:profile.name,storageReady:true,sample:isSampleProfile(id)};}
  catch{return {kind:'unavailable'};}
}
export async function resolveIdentity(api = accountApi) {
  try {
    const result = await api.identity();
    if (result?.kind === 'verified' && typeof result.sessionKey === 'string' &&
        /^[A-Za-z0-9_-]{43}$/.test(result.sessionKey) && Number.isFinite(result.expiresAt) && result.expiresAt > Date.now()) {
      return result;
    }
    if (result?.kind === 'local') return hasAccountMarker()?{kind:'entry'}:await browserIdentity();
    return { kind: 'unavailable' };
  } catch (error) {
    if(error.message!=='signed_out'&&!hasAccountMarker()&&selectedBrowserProfile()&&!window.location.pathname.startsWith('/account'))return browserIdentity();
    return { kind: error.message === 'signed_out' ? 'entry' : 'unavailable',reason:error.message };
  }
}

function stopLegacy() {
  invalidateActiveRequests();
  socketService.disconnect();
}
function accountSignedOut() {
  stopLegacy();
  markAccountTransition();
}
function returnToLocal() {
  stopLegacy();
  allowLocalEntry();
  refreshIdentity('/');
}
export async function signOutAccount() {
  const result = await accountApi.signOut();
  if (!result.signedOut) throw new Error('sign out failed');
  accountSignedOut();
  refreshIdentity('/account');
}

// The identity gate is above the original app shell. No legacy API, socket,
// query cache or component mounts during verification or account entry.
export default function CommonIdentity({ renderApp }) {
  const [identity, setIdentity] = useState({ kind: 'checking' });
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const generation = useRef(0);
  const check = useCallback(async (path, requireAccount = false, quietSession = null) => {
    const current = ++generation.current;
    if(!quietSession){stopLegacy();setIdentity({ kind: 'checking' });}
    const result = await resolveIdentity();
    if (generation.current !== current) return;
    // A focus check of the same unexpired server session is not an identity
    // transition. Keep the mounted dashboard, queries and unsaved form state.
    if(quietSession&&result.kind==='verified'&&result.sessionKey===quietSession){setIdentity(result);return;}
    if(quietSession){stopLegacy();setIdentity({kind:'checking'});}
    try {
      if (result.kind === 'verified') {
        await recordVerifiedSession(result.sessionKey, () => generation.current === current);
      } else if (requireAccount || result.kind === 'entry') {
        if (!hasAccountMarker()) markAccountTransition();
        result.kind = 'entry';
      }
    } catch {
      if (generation.current === current) setIdentity({ kind: 'unavailable' });
      return;
    }
    if (generation.current !== current) return;
    if (path && (!requireAccount || result.kind === 'verified')) navigate(path, { replace: true });
    setIdentity(result);
  }, [navigate]);
  // Router navigation changes the navigate function. A route change alone
  // must never restart a session or discard a pending form.
  const latest = useRef(check);
  useEffect(() => { latest.current = check; }, [check]);
  const enterAccount = useCallback(() => latest.current('/', true), []);
  useEffect(() => {
    const lifetime = generation;
    const recheck = event => { void latest.current(event?.detail); };
    const changed = event => {
      if (event.key === null || [IDENTITY_MARKER, BROWSER_SELECTION, 'activeProfile',
        'profileToken', 'signedOut', 'demoMode'].includes(event.key)) recheck();
    };
    const restored = event => { if (event.persisted) recheck(); };
    window.addEventListener('equitysaar:identity', recheck);
    window.addEventListener('storage', changed);
    window.addEventListener('pageshow', restored);
    recheck();
    return () => {
      lifetime.current++;
      window.removeEventListener('equitysaar:identity', recheck);
      window.removeEventListener('storage', changed);
      window.removeEventListener('pageshow', restored);
    };
  }, []);
  useEffect(() => {
    if (identity.kind !== 'verified') return;
    const recheck = () => refreshIdentity();
    const timer = setTimeout(recheck, Math.max(0, identity.expiresAt - Date.now()));
    const focus = () => {
      if(document.visibilityState!=='visible')return;
      if(identity.expiresAt>Date.now())void latest.current(undefined,false,identity.sessionKey);
      else recheck();
    };
    document.addEventListener('visibilitychange', focus);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', focus); };
  }, [identity]);
  // Recovery remains an entry route even without an ordinary session.
  if (identity.kind !== 'checking' && pathname.replace(/\/$/, '') === '/account/reset-password') return <ThemeProvider theme={createAlgoTheme(localStorage.getItem('algox.colorMode') === 'light' ? 'light' : 'dark')}><CssBaseline /><Container maxWidth="sm" sx={{pt:4}}><ResetPassword /></Container></ThemeProvider>;
  if (identity.kind === 'verified') return renderApp(identity);
  if (['local','browser'].includes(identity.kind) && pathname.replace(/\/$/, '') !== '/account') return renderApp(identity);
  const theme = createAlgoTheme(localStorage.getItem('algox.colorMode') === 'light' ? 'light' : 'dark');
  return <ThemeProvider theme={theme}><CssBaseline /><Container maxWidth="md" sx={{ pt: 4, pb: 4 }}>
    {identity.kind === 'checking' ? <StatePanel kind="loading" title="Checking access…" /> :
      identity.kind === 'unavailable' ? <Alert severity="warning" action={<Button onClick={() => refreshIdentity()}>Retry</Button>}>{identity.reason==='wrong_origin'?'Open the configured application at http://127.0.0.1:3000.':identity.reason==='auth_unconfigured'?'Verified account sign-in is not configured on the backend.':identity.reason==='identity_unavailable'?'The identity provider could not verify your session. Retry after checking connectivity.':'Identity could not be verified. Check that the backend is running and retry.'} No private data has been loaded.</Alert> :
        <Box>
          <Button onClick={returnToLocal} sx={{ mb: 2 }}>Back to guest or local profile access</Button>
          <Account inline onVerified={enterAccount} onSignedOut={accountSignedOut} />
        </Box>}
  </Container></ThemeProvider>;
}
