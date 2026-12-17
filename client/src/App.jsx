import axios from 'axios';
import { refreshIdentity,sessionSignal } from './services/lifecycle';
import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, Link, useLocation } from 'react-router';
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
import DashboardIcon from '@mui/icons-material/Dashboard';
import ShowChart from '@mui/icons-material/ShowChart';
import TrendingUp from '@mui/icons-material/TrendingUp';
import History from '@mui/icons-material/History';
import SettingsIcon from '@mui/icons-material/Settings';
import RadarIcon from '@mui/icons-material/Radar';
import SearchIcon from '@mui/icons-material/Search';
import GridView from '@mui/icons-material/GridView';
import NotificationsActive from '@mui/icons-material/NotificationsActive';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import ScienceIcon from '@mui/icons-material/Science';
import HomeIcon from '@mui/icons-material/Home';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import ChangeHistory from '@mui/icons-material/ChangeHistory';
import PortfolioIcon from '@mui/icons-material/AccountBalance';
import Analytics from '@mui/icons-material/Analytics';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ExpandLess from '@mui/icons-material/ExpandLess';
import MenuIcon from '@mui/icons-material/Menu';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import LightMode from '@mui/icons-material/LightMode';
import DarkMode from '@mui/icons-material/DarkMode';
import Logout from '@mui/icons-material/Logout';
import { ListSubheader } from '@mui/material';

import PageHelp from './components/Help/PageHelp';
import socketService from './services/socket.service';
import SignIn from './components/Access/SignIn';
import { leaveBrowserProfile } from './services/browserWorkspace';
import CommonIdentity, { signOutAccount } from './services/CommonIdentity';
import ScopedPage from './components/Access/ScopedPage';
import { PageHeader } from './design-system/components';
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
const AdminControlCenter=lazy(()=>import('./components/Settings/AdminControlCenter'));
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

function AccountSection({ identity }) {
  return <Box sx={{ minWidth: 0 }}>
    <PageHeader title="My account" description="Manage access to your private investment workspace." />
    <Alert severity="success" sx={{ mb: 2 }}>Signed in to your verified account. Connecting Zerodha is optional.</Alert>
    {identity.storageReady ? <Button component={Link} to="/settings" variant="outlined">Manage profile and Zerodha</Button> :
      <Alert severity="info">Account storage is not configured. Your existing local profile remains separate.</Alert>}
  </Box>;
}

function AppShell({ identity }) {
  const {pathname}=useLocation();
  useEffect(()=>{
    window.scrollTo(0,0);
    document.getElementById('main-content')?.focus({preventScroll:true});
  },[pathname]);
  const verified = identity.kind === 'verified';
  const browser=identity.kind==='browser';
  const scoped=verified||browser;
  const activeProfile = scoped ? null : getActiveProfile();
  const subject=verified?identity.sessionKey:browser?identity.profileId:activeProfile;
  const [signOutError, setSignOutError] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const signOut = async () => {
    if(browser){leaveBrowserProfile();if(!identity.sample)clearActiveProfile();refreshIdentity('/');return;}
    if (!verified) {
      const lifetime=sessionSignal();
      setSigningOut(true);
      // Drop only this profile's local broker session. Explicit disconnect revokes upstream.
      try { await axios.post('/api/broker/end-session',{}, {timeout:3000}); }
      catch { /* Offline logout must still clear this browser. */ }
      if(!lifetime.aborted&&getActiveProfile()===activeProfile){clearActiveProfile();refreshIdentity('/');}
      return;
    }
    setSigningOut(true); setSignOutError(false);
    try { await signOutAccount(); }
    catch { setSignOutError(true); setSigningOut(false); }
  };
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
  const [operator,setOperator]=useState(false);
  const [modeLocked, setModeLocked] = useState(false);
  const [vixData, setVixData] = useState(null); // { vix, condition }
  const [demoMode, setDemoMode] = useState(() => {
    // Optimistic local state from localStorage while we confirm with server
    return localStorage.getItem('demoMode') === 'true';
  });

  useEffect(() => {
    if (scoped) return;
    // return_session: first load on a calendar day after the previous one (D1/D7 retention is derived from these)
    if (getActiveProfile()) {
      const day = new Date().toLocaleDateString('en-CA');
      const last = localStorage.getItem('lastSessionDay');
      if (last && last !== day) track('return_session', { daysSince: Math.round((new Date(day) - new Date(last)) / 86400000) });
      localStorage.setItem('lastSessionDay', day);
    }
    fetch('/health', { headers: { Accept: 'application/json' } }).then(r => r.ok ? r.json() : null).then(d => setOperatingMode(d?.operatingMode || null)).catch(() => {});
    if (!activeProfile) return;
    // Sync demo mode state from server on mount
    apiService.getDemoMode()
      .then(res => {
        const serverEnabled = res.data?.enabled;
        if (typeof serverEnabled !== 'boolean') throw new Error('Server mode unavailable');
        setDemoMode(serverEnabled);
        setOperator(res.data.operator===true);
        setModeLocked(!!res.data.locked);
        setModeConfirmed(true);
        setModeError(false);
        localStorage.setItem('demoMode', serverEnabled);
      })
      .catch(() => setModeError(true));

  }, [activeProfile, scoped]);

  useEffect(()=>{
    if (!operator || !modeConfirmed || switchingMode || !activeProfile) return;
    socketService.connect(activeProfile,localStorage.getItem('profileToken'));
    socketService.on('ticker:connected', () => setTickerStatus('connected'));
    socketService.on('ticker:disconnected', () => setTickerStatus('disconnected'));
    socketService.on('ticker:error', () => setTickerStatus('error'));
    socketService.on('vix_update', (data) => setVixData(data));

    apiService.get('/market/vix').then(({data:d}) => {
      if (d.vix) setVixData({ vix: d.vix, condition: d.condition });
    }).catch(() => {});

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
  }, [activeProfile, operator, modeConfirmed, switchingMode]);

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
      refreshIdentity();
    } catch (err) {
      // A lost response does not establish whether the server changed mode.
      setModeConfirmed(false);
      setModeError(true);
      setSwitchingMode(false);
      console.error('Could not confirm data mode');
      window.alert(err.response?.data?.error
        ? `Could not switch mode: ${err.response.data.error}`
        : 'Could not switch mode - the backend is not reachable. Start it with "npm run dev" (port 5000) and try again.');
    }
  };

  const queryMode = browser?'browser':verified ? (identity.storageReady ? 'account' : 'unknown') : modeConfirmed && !switchingMode ? (demoMode ? 'demo' : 'live') : 'unknown';
  const safeRoute = (title, element) => scoped && !identity.storageReady ? <ScopedPage title={title} /> : privateRoute(element);
  const privateRoute = element => queryMode !== 'unknown' ? element : (
    <Alert severity={modeError ? 'warning' : 'info'} action={modeError && <Button onClick={() => refreshIdentity()}>Retry</Button>}>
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
      header: 'Investments',
      items: [
        { text: 'My Stocks',  icon: <ChangeHistory />,       path: '/my-stocks' },
        { text: 'Watchlist', icon: <ChangeHistory />, path: '/watchlist' },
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
        ...(verified&&identity.admin?[{text:'Admin Control Center',icon:<SettingsIcon/>,path:'/admin'}]:[]),
        { text: 'My account', icon: <PortfolioIcon />, path: '/account' },
      ]
    },
  ];

  if (!activeProfile && !scoped) {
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
              {browser?<Chip label={identity.sample?'Sample playground':'Browser profile'} size="small" variant="outlined" />:verified ? <Chip label="Verified account" size="small" variant="outlined" /> : <Tooltip title={!modeConfirmed ? 'Waiting for server mode' : modeLocked ? 'Server mode is locked' : 'Switch data mode'}>
                <span><Chip label={!modeConfirmed ? 'Mode unknown' : demoMode ? 'Demo' : operatingMode === 'brokerless' ? 'Daily data' : 'Live data'} size="small" variant="outlined" color={modeConfirmed && demoMode ? 'warning' : 'default'} clickable={modeConfirmed && !modeLocked && !switchingMode} onClick={modeConfirmed && !modeLocked && !switchingMode ? toggleDemoMode : undefined} /></span>
              </Tooltip>}
              {operator && vixData && <Chip label={`VIX ${vixData.vix?.toFixed(1) ?? '—'}`} size="small" variant="outlined" sx={{ display: { xs: 'none', md: 'inline-flex' } }} />}
              {operator && <Typography variant="caption" sx={{ color: "text.secondary", display: { xs: 'none', lg: 'block' } }}>Ticker: {tickerStatus}</Typography>}
              <Tooltip title="Switch colour theme"><IconButton aria-label="Switch colour theme" onClick={toggleTheme}>{colorMode === 'dark' ? <LightMode /> : <DarkMode />}</IconButton></Tooltip>
              <Tooltip title={verified ? 'Sign out of account' : 'Sign out of '+(browser?identity.profileName:activeProfile)}><span><IconButton aria-label="Sign out" disabled={signingOut} onClick={signOut}><Logout /></IconButton></span></Tooltip>
            </Toolbar>
          </AppBar>
          <Drawer variant={mobile ? 'temporary' : 'permanent'} open={mobile ? mobileOpen : true} onClose={() => setMobileOpen(false)}
            sx={{ width: mobile ? 0 : drawerWidth, flexShrink: 0, '& .MuiDrawer-paper': { width: drawerWidth, boxSizing: 'border-box' } }}>
            {!mobile && <Toolbar sx={{ minHeight: 64 }} />}
            <Box component="nav" aria-label="Main navigation" sx={{ overflow: 'auto', px: rail ? .75 : 1.25, py: .75 }}>
              {mobile && <Box sx={{ px: 1, pb: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Typography variant="h6">{APP_NAME}</Typography><IconButton aria-label="Close navigation" onClick={() => setMobileOpen(false)}><ChevronLeft /></IconButton></Box>}
              {!rail && !verified && <Typography variant="caption" sx={{ color: "text.secondary", px: 1, display: 'block', overflowWrap: 'anywhere', mb: 1 }}>{browser?identity.profileName:verified ? 'Verified account' : `${activeProfile?.startsWith('guest-') ? 'Guest' : 'Local profile'} · ${activeProfile}`}</Typography>}
              <List dense disablePadding>
                {navSections.map((section, si) => (
                  <React.Fragment key={si}>
                    {section.header && !rail && (section.collapsible ?
                      <Button fullWidth size="small" color="inherit" aria-expanded={advancedOpen} endIcon={advancedOpen ? <ExpandLess /> : <ExpandMore />} onClick={() => setAdvancedOpen(o => !o)} sx={{ justifyContent: 'space-between', color: 'text.secondary', fontSize: '.75rem' }}>{section.header}</Button> :
                      <ListSubheader disableSticky sx={{ bgcolor: 'transparent', lineHeight: '23px', fontSize: '.72rem', color: 'text.secondary', px: 1 }}>{section.header}</ListSubheader>)}
                    <Collapse in={rail || !section.collapsible || advancedOpen} timeout="auto">
                      {section.items.map(item => (
                        <ListItem key={item.path} disablePadding>
                          <Tooltip title={rail ? item.text : ''} placement="right">
                            <ListItemButton component={NavLink} to={item.path} end aria-label={item.text} onClick={() => { setMobileOpen(false); if (section.collapsible) setAdvancedOpen(true); }}
                              sx={{ minHeight: mobile ? 42 : 34, py: 0, px: rail ? 1 : 1.25, justifyContent: rail ? 'center' : 'flex-start', '&.active': { fontWeight: 650 } }}>
                              <ListItemIcon sx={{ minWidth: rail ? 0 : 32, color: 'text.secondary', '& svg': { fontSize: '1.15rem' } }}>{item.icon}</ListItemIcon>
                              {!rail && <ListItemText primary={item.text} slotProps={{ primary: { sx: { fontSize: '.82rem', fontWeight: 'inherit' } } }} />}
                            </ListItemButton>
                          </Tooltip>
                        </ListItem>
                      ))}
                    </Collapse>
                    {si < navSections.length - 1 && <Divider sx={{ my: .5 }} />}
                  </React.Fragment>
                ))}
              </List>
            </Box>
          </Drawer>
          <Box component="main" id="main-content" tabIndex={-1} sx={{ flexGrow: 1, minWidth: 0, p: { xs: 1.5, sm: 2.5, lg: 3 } }}>
            <Toolbar sx={{ minHeight: 64 }} />
            <Container maxWidth="xl" disableGutters>
              {signOutError && <Alert severity="warning" sx={{ mb: 2 }}>Sign-out could not be confirmed. Retry before switching identity.</Alert>}
              {!scoped && <MarketModeNotice mode={operatingMode} />}
              <Suspense fallback={<Box role="status" sx={{ p: 3 }}><Typography sx={{ color: "text.secondary" }}>Loading page…</Typography></Box>}>
              <PrivateQueryProvider key={JSON.stringify([subject, queryMode])} subject={subject} mode={queryMode} operator={!scoped&&operator}>
              <Routes>
                <Route path="/" element={safeRoute("Today", <IntelligenceHome />)} />
                <Route path="/my-stocks" element={safeRoute("My Stocks", <MyStocks key="holdings" />)} />
                <Route path="/watchlist" element={safeRoute("Watchlist", <MyStocks key="watchlist" watchlistOnly />)} />
                <Route path="/dashboard" element={safeRoute("Trading dashboard", <Dashboard />)} />
                <Route path="/filter" element={safeRoute("Stock filter", <StockFilter />)} />
                <Route path="/strategies" element={safeRoute("Strategy builder", <StrategyBuilder />)} />
                <Route path="/settings" element={safeRoute("Profile & settings", <Settings browser={browser} verified={verified} sample={identity.sample===true} />)} />
                {verified&&identity.admin&&<Route path="/admin" element={<AdminControlCenter session={identity.sessionKey}/>}/>}
                <Route path="/account" element={verified ? <AccountSection identity={identity} /> : <ScopedPage title="My account" />} />
                <Route path="/trades" element={safeRoute("Trade history", <TradeHistory />)} />
                <Route path="/radar" element={safeRoute("Order flow radar", <RadarDashboard />)} />
                <Route path="/scanner" element={safeRoute("Market scanner", <StockScanner />)} />
                <Route path="/heatmap" element={safeRoute("Sector heatmap", <SectorHeatmap />)} />
                <Route path="/alerts" element={safeRoute("Alerts", <AlertManager />)} />
                <Route path="/journal" element={safeRoute("Trade journal", <TradeJournal />)} />
                <Route path="/backtest" element={safeRoute("Backtesting", <Backtest />)} />
                <Route path="/opportunities" element={safeRoute("Research priority", <OpportunityRanking />)} />
                <Route path="/portfolio" element={safeRoute("Portfolio intelligence", <PortfolioIntelligence />)} />
                <Route path="/attribution" element={safeRoute("Performance attribution", <Attribution />)} />
                {!import.meta.env.PROD && <Route path="/design-system" element={safeRoute("Design system", <Playground />)} />}
              </Routes>
              </PrivateQueryProvider>
              </Suspense>
              <PageHelp />
              <Typography variant="caption" component="div" sx={{ color: "text.secondary", mt: 4, pt: 2, borderTop: 1, borderColor: 'divider', textAlign: 'center' }}>
                Market intelligence for research. Not investment advice. Daily data can be delayed; check source dates.
                {FEEDBACK_URL && (
                  <> · <a href={FEEDBACK_URL} target="_blank" rel="noreferrer" onClick={() => { if (!verified) track('feedback_clicked'); }} style={{ color: 'inherit' }}>Send feedback</a></>
                )}
              </Typography>
            </Container>
          </Box>
        </Box>

    </ThemeProvider>
  );
}

export default function App() {
  return <Router><CommonIdentity renderApp={identity => <AppShell key={identity.sessionKey || identity.profileId || identity.kind} identity={identity} />} /></Router>;
}
