import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import {
  AppBar,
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
  createTheme,
  Chip,
  Tooltip,
  Divider,
  Collapse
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
  ExpandLess
} from '@mui/icons-material';
import { ListSubheader } from '@mui/material';

import IntelligenceHome from './components/IntelligenceHome/IntelligenceHome';
import Dashboard from './components/Dashboard/Dashboard';
import StockFilter from './components/StockFilter/StockFilter';
import StrategyBuilder from './components/StrategyBuilder/StrategyBuilder';
import TradeHistory from './components/TradeHistory/TradeHistory';
import Settings from './components/Settings/Settings';
import RadarDashboard from './components/RadarDashboard/RadarDashboard';
import StockScanner from './components/StockScanner/StockScanner';
import SectorHeatmap from './components/Heatmap/SectorHeatmap';
import AlertManager from './components/AlertManager/AlertManager';
import TradeJournal from './components/TradeJournal/TradeJournal';
import Backtest from './components/Backtest/Backtest';
import OpportunityRanking from './components/Opportunities/OpportunityRanking';
import PortfolioIntelligence from './components/Portfolio/PortfolioIntelligence';
import Attribution from './pages/Attribution';
import PageHelp from './components/Help/PageHelp';
import MyStocks from './components/MyStocks/MyStocks';
import socketService from './services/socket.service';
import SignIn from './components/Access/SignIn';
import { getActiveProfile, clearActiveProfile } from './services/activeProfile';
import { track, FEEDBACK_URL } from './services/usage';
import apiService from './services/api.service';

const drawerWidth = 240;

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
    success: {
      main: '#4caf50',
    },
    error: {
      main: '#f44336',
    },
  },
});

function App() {
  const activeProfile = getActiveProfile();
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
    // return_session: first load on a calendar day after the previous one (D1/D7 retention is derived from these)
    if (getActiveProfile()) {
      const day = new Date().toLocaleDateString('en-CA');
      const last = localStorage.getItem('lastSessionDay');
      if (last && last !== day) track('return_session', { daysSince: Math.round((new Date(day) - new Date(last)) / 86400000) });
      localStorage.setItem('lastSessionDay', day);
    }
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
        const serverEnabled = res.data.enabled;
        setDemoMode(serverEnabled);
        setModeLocked(!!res.data.locked);
        localStorage.setItem('demoMode', serverEnabled);
      })
      .catch(() => {});

    // Browser notifications for scanner matches
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    socketService.on('scanner:new_match', (match) => {
      if (Notification.permission === 'granted') {
        new Notification(`📡 Scanner: ${match.symbol}`, {
          body: `${match.templateName} — RSI ${match.rsi?.toFixed(1) ?? '—'} | Vol ${match.volumeVsAvg?.toFixed(1) ?? '—'}×`,
          icon: '/favicon.ico',
          tag: `scanner-${match.symbol}`,
        });
      }
    });

    return () => { socketService.disconnect(); };
  }, []);

  const toggleDemoMode = async () => {
    if (modeLocked) { window.alert('This server runs in a fixed mode (sample data). Mode switching is disabled here.'); return; }
    const next = !demoMode;
    try {
      await apiService.setDemoMode(next);
      setDemoMode(next);
      localStorage.setItem('demoMode', next);
      // Reload the page so all components re-fetch with the new mode
      window.location.reload();
    } catch (err) {
      console.error('Failed to toggle demo mode:', err);
      window.alert(err.response?.data?.error
        ? `Could not switch mode: ${err.response.data.error}`
        : 'Could not switch mode - the backend is not reachable. Start it with "npm run dev" (port 5000) and try again.');
    }
  };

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
        <SignIn />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <Box sx={{ display: 'flex' }}>
          <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
            <Toolbar>
              <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1, fontWeight: 'bold', letterSpacing: 0.5 }}>
                Algo-X
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Tooltip title="Signed in as this profile. Click to sign out / switch profile.">
                  <Chip label={activeProfile} size="small" variant="outlined"
                    onClick={() => { clearActiveProfile(); window.location.reload(); }}
                    sx={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)', cursor: 'pointer' }} />
                </Tooltip>
                <Tooltip title={demoMode ? 'Demo mode ON — using mock data. Click to switch to live.' : 'Live mode — click to enable mock/demo data.'}>
                  <Chip
                    label={demoMode ? '⚡ DEMO' : 'LIVE'}
                    size="small"
                    onClick={toggleDemoMode}
                    sx={{
                      cursor: 'pointer',
                      bgcolor: demoMode ? 'warning.dark' : 'transparent',
                      border: demoMode ? 'none' : '1px solid rgba(255,255,255,0.3)',
                      color: 'white',
                      fontWeight: 'bold',
                      fontSize: '0.72rem',
                      '&:hover': { opacity: 0.85 }
                    }}
                  />
                </Tooltip>
                {vixData && (
                  <Tooltip title={`India VIX — ${vixData.condition || 'NORMAL'}`}>
                    <Chip
                      label={`VIX ${vixData.vix?.toFixed(1) ?? '—'}`}
                      size="small"
                      sx={{
                        bgcolor: vixData.vix >= 25
                          ? 'error.dark'
                          : vixData.vix >= 20
                          ? 'warning.dark'
                          : vixData.vix >= 15
                          ? '#1565c0'
                          : 'success.dark',
                        color: 'white',
                        fontWeight: 'bold',
                        fontSize: '0.75rem'
                      }}
                    />
                  </Tooltip>
                )}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      backgroundColor: tickerStatus === 'connected' ? 'success.main' : 'error.main'
                    }}
                  />
                  <Typography variant="body2">
                    {tickerStatus === 'connected' ? 'Live' : 'Disconnected'}
                  </Typography>
                </Box>
              </Box>
            </Toolbar>
          </AppBar>

          <Drawer
            variant="permanent"
            sx={{
              width: drawerWidth,
              flexShrink: 0,
              [`& .MuiDrawer-paper`]: { width: drawerWidth, boxSizing: 'border-box' },
            }}
          >
            <Toolbar />
            <Box sx={{ overflow: 'auto' }}>
              <List dense>
                {navSections.map((section, si) => (
                  <React.Fragment key={si}>
                    {section.header && (
                      <ListSubheader
                        onClick={section.collapsible ? () => setAdvancedOpen(o => !o) : undefined}
                        sx={{
                          bgcolor: 'transparent', lineHeight: '28px', fontSize: '0.65rem', letterSpacing: 1.2, mt: si > 0 ? 0.5 : 0,
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          cursor: section.collapsible ? 'pointer' : 'default',
                        }}
                      >
                        {section.header}
                        {section.collapsible && (advancedOpen ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />)}
                      </ListSubheader>
                    )}
                    <Collapse in={!section.collapsible || advancedOpen} timeout="auto" unmountOnExit={false}>
                    {section.items.map((item) => (
                      <ListItem key={item.text} disablePadding>
                        <ListItemButton
                          component={item.soon ? 'div' : Link}
                          to={item.soon ? undefined : item.path}
                          disabled={item.soon}
                          sx={{ opacity: item.soon ? 0.45 : 1, py: 0.6 }}
                        >
                          <ListItemIcon sx={{ minWidth: 36, '& svg': { fontSize: '1.1rem' } }}>{item.icon}</ListItemIcon>
                          <ListItemText
                            primary={item.text}
                            primaryTypographyProps={{ fontSize: '0.85rem' }}
                          />
                          {item.soon && (
                            <Chip label="soon" size="small" sx={{ fontSize: '0.6rem', height: 16, px: 0 }} />
                          )}
                        </ListItemButton>
                      </ListItem>
                    ))}
                    </Collapse>
                    {si < navSections.length - 1 && <Divider sx={{ my: 0.5 }} />}
                  </React.Fragment>
                ))}
              </List>
            </Box>
          </Drawer>

          <Box component="main" sx={{ flexGrow: 1, p: 3 }}>
            <Toolbar />
            <Container maxWidth="xl">
              <PageHelp />
              <Routes>
                <Route path="/" element={<IntelligenceHome />} />
                <Route path="/my-stocks" element={<MyStocks />} />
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
                <Route path="/portfolio" element={<PortfolioIntelligence />} />
                <Route path="/attribution" element={<Attribution />} />
              </Routes>
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 4, pt: 2, borderTop: 1, borderColor: 'divider', textAlign: 'center' }}>
                Market intelligence for research. Not investment advice. Free-feed data may be ~15 minutes delayed.
                {FEEDBACK_URL && (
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

export default App;
