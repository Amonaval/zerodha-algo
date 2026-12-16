import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Container, CssBaseline, ThemeProvider } from '@mui/material';
import { accountApi } from '../account/api';
import Account from '../account/Account';
import ResetPassword from '../account/ResetPassword';
import { createAlgoTheme } from '../design-system/theme';
import { StatePanel } from '../design-system/components';
import { invalidateActiveRequests } from './activeProfile';
import { selectedBrowserProfile,readBrowserProfile,BROWSER_SELECTION } from './browserWorkspace';
import socketService from './socket.service';
import { IDENTITY_MARKER, hasAccountMarker, markAccountTransition, recordVerifiedSession, allowLocalEntry } from './identityMarker';

// Only the server's verified identity response authorizes account mode.
// A local marker can prohibit fallback but cannot establish a verified identity.
async function browserIdentity(){
  const id=selectedBrowserProfile();
  if(!id)return {kind:'local'};
  try{const profile=await readBrowserProfile(id);return {kind:'browser',profileId:id,profileName:profile.name,storageReady:true};}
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
    return { kind: error.message === 'signed_out' ? 'entry' : 'unavailable' };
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
  window.location.assign('/');
}
export async function signOutAccount() {
  stopLegacy();
  const result = await accountApi.signOut();
  if (!result.signedOut) throw new Error('sign out failed');
  accountSignedOut();
  window.location.replace('/account');
}

// The identity gate is above the original app shell. No legacy API, socket,
// query cache or component mounts during verification or account entry.
export default function CommonIdentity({ renderApp }) {
  const [identity, setIdentity] = useState({ kind: 'checking' });
  const enterAccount = useCallback(async () => {
    stopLegacy();
    // Recheck the HttpOnly cookie via the server before mounting any shell.
    const result = await resolveIdentity();
    if (result.kind !== 'verified') {
      if (!hasAccountMarker()) markAccountTransition();
      setIdentity({ kind: 'entry' });
      throw new Error('Session could not be restored');
    }
    await recordVerifiedSession(result.sessionKey);
    // The parent owns entry/navigation. BrowserRouter is mounted only after
    // the original Today URL and verified state have both been established.
    window.history.replaceState(null, '', '/');
    setIdentity(result);
  }, []);
  useEffect(() => {
    let active = true;
    resolveIdentity().then(async result => {
      if (!active) return;
      if (result.kind === 'verified' || result.kind === 'entry') {
        stopLegacy();
        try {
          if (result.kind === 'verified') await recordVerifiedSession(result.sessionKey);
          else if (!hasAccountMarker()) markAccountTransition();
        } catch {
          if (active) setIdentity({ kind: 'unavailable' });
          return;
        }
      }
      if (active) setIdentity(result);
    });
    const changed = event => {
      if (event.key === null || event.key === IDENTITY_MARKER || event.key === BROWSER_SELECTION) {
        stopLegacy();
        window.location.reload();
      }
    };
    const restored = event => { if (event.persisted) { stopLegacy(); window.location.reload(); } };
    window.addEventListener('storage', changed);
    window.addEventListener('pageshow', restored);
    return () => {
      active = false;
      window.removeEventListener('storage', changed);
      window.removeEventListener('pageshow', restored);
    };
  }, []);
  useEffect(() => {
    if (identity.kind !== 'verified') return;
    const recheck = () => { stopLegacy(); window.location.reload(); };
    const timer = setTimeout(recheck, Math.max(0, identity.expiresAt - Date.now()));
    // Re-verify on focus without trusting a cached identity from an earlier tab.
    const focus = () => { if (document.visibilityState === 'visible') recheck(); };
    document.addEventListener('visibilitychange', focus);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', focus); };
  }, [identity]);
  // Recovery remains an entry route even without an ordinary session.
  if (window.location.pathname.replace(/\/$/, '') === '/account/reset-password') return <ThemeProvider theme={createAlgoTheme(localStorage.getItem('algox.colorMode') === 'light' ? 'light' : 'dark')}><CssBaseline /><Container maxWidth="sm" sx={{pt:4}}><ResetPassword /></Container></ThemeProvider>;
  if (identity.kind === 'verified') return renderApp(identity);
  if (['local','browser'].includes(identity.kind) && window.location.pathname.replace(/\/$/, '') !== '/account') return renderApp(identity);
  const theme = createAlgoTheme(localStorage.getItem('algox.colorMode') === 'light' ? 'light' : 'dark');
  return <ThemeProvider theme={theme}><CssBaseline /><Container maxWidth="md" sx={{ pt: 4, pb: 4 }}>
    {identity.kind === 'checking' ? <StatePanel kind="loading" title="Checking access…" /> :
      identity.kind === 'unavailable' ? <Alert severity="warning" action={<Button onClick={() => window.location.reload()}>Retry</Button>}>Identity could not be verified. No private data has been loaded.</Alert> :
        <Box>
          <Button onClick={returnToLocal} sx={{ mb: 2 }}>Back to guest or local profile access</Button>
          <Account inline onVerified={enterAccount} onSignedOut={accountSignedOut} />
        </Box>}
  </Container></ThemeProvider>;
}
