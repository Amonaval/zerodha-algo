import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, useLocation } from 'react-router';
import {
  AppBar,
  Alert,
  Toolbar,
  Typography,
  Container,
  Box,
  Drawer,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemButton,
  CssBaseline,
  ThemeProvider,
  Chip,
  Tooltip,
  Divider,
  Collapse,
  IconButton,
  Button,
  useMediaQuery,
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  ShowChart,
  TrendingUp,
  History,
  Settings as SettingsIcon,
  Radar as RadarIcon,
  Search as SearchIcon,
  GridView,
  NotificationsActive,
  MenuBook as MenuBookIcon,
  Science as ScienceIcon,
  Home as HomeIcon,
  LightbulbOutlined,
  ChangeHistory,
  AccountBalance as PortfolioIcon,
  Analytics,
  ExpandMore,
  ExpandLess,
  Menu as MenuIcon,
  ChevronLeft,
  LightMode,
  DarkMode,
  Logout,
} from '@mui/icons-material';
import { ListSubheader } from '@mui/material';

import PageHelp from './components/Help/PageHelp';
import socketService from './services/socket.service';
import SignIn from './components/Access/SignIn';
import Account from './account/Account.jsx';
import Workspace from './account/Workspace.jsx';
import { getActiveProfile, clearActiveProfile, invalidateActiveRequests } from './services/activeProfile';
import { PrivateQueryProvider } from './services/PrivateQueryProvider';
import { track, FEEDBACK_URL } from './services/usage';
import apiService from './services/api.service';
import { APP_NAME } from './design-system/brand';
import { createAlgoTheme } from './design-system/theme';

const IntelligenceHome = lazy(() => import('./components/IntelligenceHome/IntelligenceHome'));
const Dashboard = lazy(() => import('./components/Dashboard/Dashboard'));
const StockFilter = lazy(() => import('./components/StockFilter/StockFilter'));
const StrategyBuilder = lazy(() => import('./components/StrategyBuilder/StrategyBuilder'));
const TradeHistory = lazy(() => import('./components/TradeHistory/TradeHistory'));
const Settings = lazy(() => import('./components/Settings/Settings'));
const RadarDashboard = lazy(() => import('./components/RadarDashboard/RadarDashboard'));
const StockScanner = lazy(() => import('./components/StockScanner/StockScanner'));
const SectorHeatmap = lazy(() => import('./components/Heatmap/SectorHeatmap'));
const AlertManager = lazy(() => import('./components/AlertManager/AlertManager'));
const TradeJournal = lazy(() => import('./components/TradeJournal/TradeJournal'));
const Backtest = lazy(() => import('./components/Backtest/Backtest'));
const OpportunityRanking = lazy(() => import('./components/Opportunities/OpportunityRanking'));
const PortfolioIntelligence = lazy(() => import('./components/Portfolio/PortfolioIntelligence'));
const Attribution = lazy(() => import('./pages/Attribution'));
const MyStocks = lazy(() => import('./components/MyStocks/MyStocks'));
const Playground = import.meta.env.DEV ? lazy(() => import('./design-system/Playground')) : null;

const expandedWidth = 232;
const railWidth = 64;


function MarketModeNotice({ mode }) {
  const { pathname } = useLocation();
  const requiresScanner = ['/opportunities', '/scanner', '/radar', '/alerts', '/strategies', '/dashboard'].includes(pathname);
  if (mode !== 'brokerless' || !requiresScanner) return null;
  return <Alert severity="info" sx={{ mb: 2 }}>Daily-data mode: scanner, ticker, strategy engine, radar and alerts are not running. These tools remain accessible, but live results or triggers may be unavailable.</Alert>;
}

function AccountRouteContent({ account }) {
  const {pathname}=useLocation();
  const sections={'/':'today','/my-stocks':'stocks','/portfolio':'portfolio','/settings':'settings'};
  const section=sections[pathname];
  // Keep the account controller mounted across supported route changes.
  // Unsupported routes must never mount components that use legacy data or sockets.
  return <Workspace {...account} embedded section={section||'unavailable'} unavailablePath={pathname}/>;
}

function ApplicationShell({ account = null }) {
  const activeProfile = account ? 'Verified account' : getActiveProfile();
  useEffect(() => { document.title = APP_NAME + ' · Investment intelligence'; }, []);
  const mobile = useMediaQuery('(max-width:899.95px)');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [compact, setCompact] = useState(() => localStorage.getItem('algox.nav.compact') === 'true');
  const [colorMode, setColorMode] = useState(() => localStorage.getItem('algox.colorMode') === 'light' ? 'light' : 'dark');
  const theme = useMemo(() => createAlgoTheme(colorMode), [colorMode]);
  const toggleTheme = () => { const next = colorMode === 'dark' ? 'light' : 'dark'; localStorage.setItem('algox.colorMode', next); setColorMode(next); };
  const toggleRail = () => { localStorage.setItem('algox.nav.compact', String(!compact)); setCompact(!compact); };
  const rail = compact && !mobile;
  const drawerWidth = rail ? railWidth : expandedWidth;
  const [modeConfirmed, setModeConfirmed] = useState(false);
  const [modeError, setModeError] = useState(false);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [operatingMode, setOperatingMode] = useState(null);
  const [tickerStatus, setTickerStatus] = useState('disconnected');
  const [advancedOpen, setAdvancedOpen] = useState(() =>
    ['/strategies', '/backtest', '/journal', '/trades', '/attribution', '/dashboard'].includes(window.location.pathname)
  );
  const [modeLocked, setModeLocked] = useState(false);
  const [vixData, setVixData] = useState(null); // { vix, condition }
  const [demoMode, setDemoMode] = useState(() => {
    // Optimistic local state from localStorage while we confirm with server
    return localStorage.getItem('demoMode') === 'true';
  });

  useEffect(() => {
    if (account) return;
    // return_session: first load on a calendar day after the previous one (D1/D7 retention is derived from these)
    if (getActiveProfile()) {
      const day = new Date().toLocaleDateString('en-CA');
      const last = localStorage.getItem('lastSessionDay');
      if (last && last !== day) track('return_session', { daysSince: Math.round((new Date(day) - new Date(last)) / 86400000) });
      localStorage.setItem('lastSessionDay', day);
    }
    fetch('/health', { headers: { Accept: 'application/json' } }).then(r => r.ok ? r.json() : null).then(d => setOperatingMode(d?.operatingMode || null)).catch(() => {});
    if (!activeProfile) return;
    socketService.connect();
    socketService.on('ticker:connected', () => setTickerStatus('connected'));
    socketService.on('ticker:disconnected', () => setTickerStatus('disconnected'));
    socketService.on('ticker:error', () => setTickerStatus('error'));
    socketService.on('vix_update', (data) => setVixData(data));

    fetch('/api/market/vix').then(r => r.json()).then(d => {
      if (d.vix) setVixData({ vix: d.vix, condition: d.condition });
    }).catch(() => {});

    // Sync demo mode state from server on mount
    apiService.getDemoMode()
      .then(res => {
        const serverEnabled = res.data?.enabled;
        if (typeof serverEnabled !== 'boolean') throw new Error('Server mode unavailable');
        setDemoMode(serverEnabled);
        setModeLocked(!!res.data.locked);
        setModeConfirmed(true);
        setModeError(false);
        localStorage.setItem('demoMode', serverEnabled);
      })
      .catch(() => setModeError(true));

    // Browser notifications for scanner matches
    socketService.on('scanner:new_match', (match) => {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(`📡 Scanner: ${match.symbol}`, {
          body: `${match.templateName} — RSI ${match.rsi?.toFixed(1) ?? '—'} | Vol ${match.volumeVsAvg?.toFixed(1) ?? '—'}×`,
          icon: '/favicon.ico',
          tag: `scanner-${match.symbol}`,
        });
      }
    });

    return () => { socketService.disconnect(); };
  }, [activeProfile, account]);

  useEffect(() => {
    if (account) return;
    const onStorage = event => {
      if (event.storageArea === localStorage && (event.key === null || ['activeProfile', 'profileToken', 'signedOut', 'demoMode'].includes(event.key))) {
        invalidateActiveRequests();
        window.location.reload();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [account]);

  const toggleDemoMode = async () => {
    if (modeLocked || !modeConfirmed || switchingMode) return;
    const next = !demoMode;
    setSwitchingMode(true);
    invalidateActiveRequests();
    try {
      const response = await apiService.setDemoMode(next);
      if (response.data?.success !== true || response.data?.enabled !== next) throw new Error('Mode change not confirmed');
      setDemoMode(next);
      localStorage.setItem('demoMode', next);
      // Reload the page so all components re-fetch with the new mode
      window.location.reload();
    } catch (err) {
      // A lost response does not establish whether the server changed mode.
      setModeConfirmed(false);
      setModeError(true);
      setSwitchingMode(false);
      console.error('Failed to toggle demo mode:', err);
      window.alert(err.response?.data?.error
        ? `Could not switch mode: ${err.response.data.error}`
        : 'Could not switch mode - the backend is not reachable. Start it with "npm run dev" (port 5000) and try again.');
    }
  };

  const queryMode = modeConfirmed && !switchingMode ? (demoMode ? 'demo' : 'live') : 'unknown';
  const privateRoute = element => queryMode !== 'unknown' ? element : (
    <Alert severity={modeError ? 'warning' : 'info'} action={modeError && <Button onClick={() => window.location.reload()}>Retry</Button>}>
      {modeError ? 'Could not confirm the server data mode. Retry before loading private data.' : 'Confirming data mode…'}
    </Alert>
  );

  const navSections = [
    {
      items: [
        { text: 'Today', icon: <HomeIcon />, path: '/' },
      ]
    },
    {
      header: 'My Stocks',
      items: [
        { text: 'My Stocks',  icon: <ChangeHistory />,       path: '/my-stocks' },
        { text: 'Portfolio',  icon: <PortfolioIcon />,       path: '/portfolio' },
        { text: 'Alerts',     icon: <NotificationsActive />, path: '/alerts' },
      ]
    },
    {
      header: 'Discover',
      items: [
        { text: 'Research Priority', icon: <LightbulbOutlined />, path: '/opportunities' },
        { text: 'Scanner',           icon: <SearchIcon />,        path: '/scanner' },
        { text: 'Order Radar',       icon: <RadarIcon />,         path: '/radar' },
        { text: 'Sector Heatmap',    icon: <GridView />,          path: '/heatmap' },
        { text: 'Stock Filter',      icon: <ShowChart />,         path: '/filter' },
      ]
    },
    {
      header: 'Advanced',
      collapsible: true,
      items: [
        { text: 'Strategies',    icon: <TrendingUp />,    path: '/strategies' },
        { text: 'Backtest',      icon: <ScienceIcon />,   path: '/backtest' },
        { text: 'Trade Journal', icon: <MenuBookIcon />,  path: '/journal' },
        { text: 'Trade History', icon: <History />,       path: '/trades' },
        { text: 'Attribution',   icon: <Analytics />,     path: '/attribution' },
        { text: 'Dashboard',     icon: <DashboardIcon />, path: '/dashboard' },
      ]
    },
    {
      items: [
        { text: 'Settings', icon: <SettingsIcon />, path: '/settings' },
      ]
    },
  ];

  if (!activeProfile) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Box sx={{ position: "fixed", top: 12, right: 12, zIndex: 1 }}><IconButton aria-label="Switch colour theme" onClick={toggleTheme}>{colorMode === "dark" ? <LightMode /> : <DarkMode />}</IconButton></Box>
        <SignIn />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <Box component="a" href="#main-content" sx={{ position: "fixed", top: 8, left: 8, p: 1, bgcolor: "background.paper", zIndex: 2000, transform: "translateY(-150%)", "&:focus": { transform: "none" } }}>Skip to content</Box>
        <Box sx={{ display: 'flex' }}>
          <AppBar position="fixed" sx={{ zIndex: t => mobile ? t.zIndex.appBar : t.zIndex.drawer + 1 }}>
            <Toolbar disableGutters sx={{ px: { xs: 1.5, sm: 2.5 }, gap: 1, minHeight: 64 }}>
              <IconButton aria-label={mobile ? 'Open navigation' : rail ? 'Expand navigation' : 'Collapse navigation'} onClick={mobile ? () => setMobileOpen(true) : toggleRail}>
                {mobile || rail ? <MenuIcon /> : <ChevronLeft />}
              </IconButton>
              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography variant="h6" component="div" noWrap sx={{ fontWeight: 750, letterSpacing: '-.04em' }}>{APP_NAME}</Typography>
                <Typography variant="caption" sx={{ color: "text.secondary", display: { xs: 'none', sm: 'block' } }}>Investment intelligence</Typography>
              </Box>
              {account ? <Chip label="Account verified" size="small" variant="outlined" color="success"/> : <>
              <Tooltip title={!modeConfirmed ? 'Waiting for server mode' : modeLocked ? 'Server mode is locked' : 'Switch data mode'}>
                <span><Chip label={!modeConfirmed ? 'Mode unknown' : demoMode ? 'Demo' : operatingMode === 'brokerless' ? 'Daily data' : 'Live data'} size="small" variant="outlined" color={modeConfirmed && demoMode ? 'warning' : 'default'} clickable={modeConfirmed && !modeLocked && !switchingMode} onClick={modeConfirmed && !modeLocked && !switchingMode ? toggleDemoMode : undefined} /></span>
              </Tooltip>
              {vixData && <Chip label={`VIX ${vixData.vix?.toFixed(1) ?? '—'}`} size="small" variant="outlined" sx={{ display: { xs: 'none', md: 'inline-flex' } }} />}
              <Typography variant="caption" sx={{ color: "text.secondary", display: { xs: 'none', lg: 'block' } }}>Ticker: {tickerStatus}</Typography>
              </>}
              <Tooltip title="Switch colour theme"><IconButton aria-label="Switch colour theme" onClick={toggleTheme}>{colorMode === 'dark' ? <LightMode /> : <DarkMode />}</IconButton></Tooltip>
              <Tooltip title={account?'Sign out':`Sign out of ${activeProfile}`}><span><IconButton aria-label="Sign out" disabled={account?.signingOut} onClick={account?account.onSignOut:() => { clearActiveProfile(); window.location.reload(); }}><Logout /></IconButton></span></Tooltip>
            </Toolbar>
          </AppBar>
          <Drawer variant={mobile ? 'temporary' : 'permanent'} open={mobile ? mobileOpen : true} onClose={() => setMobileOpen(false)}
            sx={{ width: mobile ? 0 : drawerWidth, flexShrink: 0, '& .MuiDrawer-paper': { width: drawerWidth, boxSizing: 'border-box' } }}>
            {!mobile && <Toolbar sx={{ minHeight: 64 }} />}
            <Box component="nav" aria-label="Main navigation" sx={{ overflow: 'auto', px: rail ? .75 : 1.25, py: 1.5 }}>
              {mobile && <Box sx={{ px: 1, pb: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Typography variant="h6">{APP_NAME}</Typography><IconButton aria-label="Close navigation" onClick={() => setMobileOpen(false)}><ChevronLeft /></IconButton></Box>}
              {!rail && <Typography variant="caption" sx={{ color: "text.secondary", px: 1, display: 'block', overflowWrap: 'anywhere', mb: 1 }}>{account?'Account':'Profile'} · {activeProfile}</Typography>}
              <List dense disablePadding>
                {navSections.map((section, si) => (
                  <React.Fragment key={si}>
                    {section.header && !rail && (section.collapsible ?
                      <Button fullWidth size="small" color="inherit" aria-expanded={advancedOpen} endIcon={advancedOpen ? <ExpandLess /> : <ExpandMore />} onClick={() => setAdvancedOpen(o => !o)} sx={{ justifyContent: 'space-between', color: 'text.secondary', fontSize: '.75rem' }}>{section.header}</Button> :
                      <ListSubheader disableSticky sx={{ bgcolor: 'transparent', lineHeight: '28px', fontSize: '.72rem', color: 'text.secondary', px: 1 }}>{section.header}</ListSubheader>)}
                    <Collapse in={rail || !section.collapsible || advancedOpen} timeout="auto">
                      {section.items.map(item => (
                        <ListItem key={item.path} disablePadding sx={{ mb: .25 }}>
                          <Tooltip title={rail ? item.text : ''} placement="right">
                            <ListItemButton component={NavLink} to={item.path} end aria-label={item.text} onClick={() => { setMobileOpen(false); if (section.collapsible) setAdvancedOpen(true); }}
                              sx={{ minHeight: 38, px: rail ? 1 : 1.25, justifyContent: rail ? 'center' : 'flex-start', '&.active': { fontWeight: 650 } }}>
                              <ListItemIcon sx={{ minWidth: rail ? 0 : 32, color: 'text.secondary', '& svg': { fontSize: '1.15rem' } }}>{item.icon}</ListItemIcon>
                              {!rail && <ListItemText primary={item.text} slotProps={{ primary: { sx: { fontSize: '.82rem', fontWeight: 'inherit' } } }} />}
                            </ListItemButton>
                          </Tooltip>
                        </ListItem>
                      ))}
                    </Collapse>
                    {si < navSections.length - 1 && <Divider sx={{ my: 1 }} />}
                  </React.Fragment>
                ))}
              </List>
            </Box>
          </Drawer>
          <Box component="main" id="main-content" tabIndex={-1} sx={{ flexGrow: 1, minWidth: 0, p: { xs: 1.5, sm: 2.5, lg: 3 } }}>
            <Toolbar sx={{ minHeight: 64 }} />
            <Container maxWidth="xl" disableGutters>
              {account ? <AccountRouteContent account={account}/> : <>
              <MarketModeNotice mode={operatingMode} />
              <PageHelp />
              <Suspense fallback={<Box role="status" sx={{ p: 3 }}><Typography sx={{ color: "text.secondary" }}>Loading page…</Typography></Box>}>
              <PrivateQueryProvider key={JSON.stringify([activeProfile, queryMode])} subject={activeProfile} mode={queryMode}>
              <Routes>
                <Route path="/" element={privateRoute(<IntelligenceHome />)} />
                <Route path="/my-stocks" element={privateRoute(<MyStocks />)} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/filter" element={<StockFilter />} />
                <Route path="/strategies" element={<StrategyBuilder />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/trades" element={<TradeHistory />} />
                <Route path="/radar" element={<RadarDashboard />} />
                <Route path="/scanner" element={<StockScanner />} />
                <Route path="/heatmap" element={<SectorHeatmap />} />
                <Route path="/alerts" element={<AlertManager />} />
                <Route path="/journal" element={<TradeJournal />} />
                <Route path="/backtest" element={<Backtest />} />
                <Route path="/opportunities" element={<OpportunityRanking />} />
                <Route path="/portfolio" element={privateRoute(<PortfolioIntelligence />)} />
                <Route path="/attribution" element={<Attribution />} />
                {!import.meta.env.PROD && <Route path="/design-system" element={<Playground />} />}
              </Routes>
              </PrivateQueryProvider>
              </Suspense>
              </>}
              <Typography variant="caption" component="div" sx={{ color: "text.secondary", mt: 4, pt: 2, borderTop: 1, borderColor: 'divider', textAlign: 'center' }}>
                Market intelligence for research. Not investment advice. Daily data can be delayed; check source dates.
                {!account && FEEDBACK_URL && (
                  <> · <a href={FEEDBACK_URL} target="_blank" rel="noreferrer" onClick={() => track('feedback_clicked')} style={{ color: 'inherit' }}>Send feedback</a></>
                )}
              </Typography>
            </Container>
          </Box>
        </Box>
      </Router>
    </ThemeProvider>
  );
}

// The server explicitly identifies the runtime. Missing or malformed replies
// fail closed rather than silently exposing the legacy application.
export default function App() {
  const [runtime,setRuntime]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/app-runtime',{cache:'no-store',credentials:'same-origin',redirect:'error',signal:controller.signal})
      .then(async response=>{
        if(!response.ok)throw new Error('runtime unavailable');
        const result=await response.json();
        if(!['legacy','account'].includes(result.runtime))throw new Error('runtime unavailable');
        if(!controller.signal.aborted)setRuntime(result.runtime);
      }).catch(()=>{if(!controller.signal.aborted)setRuntime('unavailable');});
    return ()=>controller.abort();
  },[]);
  if(runtime==='legacy')return <ApplicationShell/>;
  const theme=createAlgoTheme(localStorage.getItem('algox.colorMode')==='light'?'light':'dark');
  return <ThemeProvider theme={theme}><CssBaseline/>
    {runtime==='account'?<Account renderWorkspace={account=><ApplicationShell key={account.session} account={account}/>}/>:<Box sx={{p:3}}>
      {runtime==='unavailable'?<Alert severity="error" action={<Button onClick={()=>window.location.reload()}>Retry</Button>}>Application backend unavailable. No private data has been loaded.</Alert>:<Typography role="status">Connecting to EquitySaar…</Typography>}
    </Box>}
  </ThemeProvider>;
}
