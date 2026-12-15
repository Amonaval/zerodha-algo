const bootStarted = Date.now();
require('dotenv').config();
require('./config/app-auth-mode').assertLegacyRuntime();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const http = require('http');
const socketIO = require('socket.io');
const cron = require('node-cron');
const connectDB = require('./config/db.config');
const logger = require('./utils/logger');

// Import routes
const authRoutes = require('./routes/auth.routes');
const marketRoutes = require('./routes/market.routes');
const orderRoutes = require('./routes/order.routes');
const strategyRoutes = require('./routes/strategy.routes');
const profileRoutes = require('./routes/profile.routes');
const radarRoutes = require('./routes/radar.routes');
const scannerRoutes = require('./routes/scanner.routes');
const heatmapRoutes = require('./routes/heatmap.routes');
const alertRoutes = require('./routes/alert.routes');
const demoRoutes = require('./routes/demo.routes');
const backtestRoutes = require('./routes/backtest.routes');
const morningBriefRoutes = require('./routes/morning-brief.routes');
const opportunitiesRoutes = require('./routes/opportunities.routes');
const changesRoutes = require('./routes/changes.routes');
const portfolioRoutes = require('./routes/portfolio.routes');
const paperTradeRoutes = require('./routes/paper-trade.routes');
const attributionRoutes = require('./routes/attribution.routes');

// Import services
const TickerService = require('./services/ticker.service');
const StrategyService = require('./services/strategy.service');
const authService = require('./services/auth.service');
const vixService = require('./services/vix.service');
const RadarService = require('./services/radar.service');
const ScannerService = require('./services/scanner.service');
const heatmapService = require('./services/heatmap.service');
const AlertService = require('./services/alert.service');
const morningBriefService = require('./services/morning-brief.service');
const opportunityService = require('./services/opportunity.service');
const evidenceService = require('./services/evidence.service');
const changeDetectionService = require('./services/change-detection.service');
const portfolioIntelligenceService = require('./services/portfolio-intelligence.service');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// Middleware
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"], // Allow inline scripts for auth.html
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'", "http://localhost:5000", "http://localhost:3000"],
      },
    },
  })
);
app.set('trust proxy', 1); // correct client IP behind Render/Railway proxies (rate limits)
app.use(compression());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from public directory
app.use(express.static('public'));

// Request logging
app.use((req, res, next) => {
  // Never log query strings: broker callbacks can contain request tokens.
  logger.debug(`${req.method} ${req.path}`);
  next();
});

// Connect to database
connectDB().then(() => logger.info(`Database initialization finished in ${Date.now() - bootStarted}ms`));

// Load saved Kite access token on startup (if available)
const initializeAuth = async () => {
  const { isDemoMode } = require('./config/kite.config');
  
  if (!isDemoMode() && require('./config/kite.config').getKiteInstance()) {
    logger.info('🔑 Attempting to load saved access token...');
    const tokenData = await authService.loadSavedAccessToken();
    
    if (tokenData) {
      logger.info('✅ Access token loaded successfully');
      // Validate the token
      const isValid = await authService.validateAccessToken().catch(() => false);
      if (!isValid) {
        logger.error('❌ Saved token is invalid or expired');
        logger.info('💡 Please authenticate at: http://localhost:' + (process.env.PORT || 5000) + '/auth.html');
      }
    } else {
      logger.warn('⚠️  No saved access token found');
      logger.info('💡 Please authenticate at: http://localhost:' + (process.env.PORT || 5000) + '/auth.html');
    }
  }
};

// Initialize auth after a short delay to ensure server is ready
setTimeout(initializeAuth, 1000);

// Seed demo data into MemoryStore before services start (runs when either demo flag is set)
const { isDemoModeDb, isDemoMode } = require('./config/kite.config');
// Seed sample data only in demo mode — live must start with real (possibly empty) data
if (isDemoMode()) {
  const seedDemo = require('./services/demo-seed.service');
  seedDemo();
}

// Initialize services
const tickerService = new TickerService(io);
const strategyService = new StrategyService(io);
const radarService = new RadarService(io);
const scannerService = new ScannerService(io);
const alertService = new AlertService(io);
vixService.io = io;
heatmapService.io = io;

// Make services available to routes
app.locals.tickerService = tickerService;
app.locals.strategyService = strategyService;
app.locals.radarService = radarService;
app.locals.scannerService = scannerService;
app.locals.alertService = alertService;
app.locals.heatmapService = heatmapService;

// Routes
app.use('/api', require('./middleware/profile-auth').middleware); // per-profile token (production)
const marketPolicy = require('./services/market-policy');
const ownerAuth = require('./middleware/owner-auth');
function applyMarketPolicy() {
  const policy = marketPolicy.get();
  radarService.stop(); alertService.stop();
  const { kiteConfig } = require('./config/kite.config');
  if (!isDemoMode() && (!kiteConfig.accessToken || !require('./config/kite.config').getKiteInstance())) return;
  radarService.config.scanIntervalMs = policy.intervalSeconds * 1000;
  if (policy.radar) radarService.start();
  if (policy.alerts) alertService.start();
}
app.locals.applyMarketPolicy = applyMarketPolicy;
app.get('/api/market-policy', (req,res) => res.json({ success: true, data: marketPolicy.get(), editable: ownerAuth.isOwner(req), quote: require('./services/kite.service').quotes.status() }));
app.put('/api/market-policy', ownerAuth.ownerOnly, (req,res) => {
  try { const data = marketPolicy.update(req.body); applyMarketPolicy(); res.json({ success: true, data }); }
  catch (_) { res.status(400).json({ success: false, error: 'Invalid settings or persistence unavailable' }); }
});
// Profile connections are independent of legacy single-account automation.
app.use('/api/broker', require('./routes/broker.routes'));
const legacyOwner = (req,res,next) => {
  if (process.env.NODE_ENV !== 'production' && !require('./middleware/profile-auth').enabled() && process.env.ENABLE_LEGACY_BROKER === 'true') return next();
  if (process.env.ENABLE_LEGACY_BROKER === 'true') return ownerAuth.ownerOnly(req,res,next);
  return res.status(403).json({success:false,error:'Legacy broker functions disabled. Use the in-app connection.'});
};
app.use('/api/auth', legacyOwner, authRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/orders', (req,res,next) => {
  if (isDemoMode()) return next();
  return legacyOwner(req,res,next);
}, orderRoutes);
app.use('/api/strategies', (req,res,next) => isDemoMode() ? next() : legacyOwner(req,res,next), strategyRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/radar', radarRoutes);
app.use('/api/scanner', scannerRoutes);
app.use('/api/heatmap', heatmapRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/demo', (req,res,next) => req.method === 'GET' || !require('./middleware/profile-auth').enabled() ? next() : ownerAuth.ownerOnly(req,res,next), demoRoutes);
app.use('/api/backtest', backtestRoutes);
app.use('/api/morning-brief', morningBriefRoutes);
app.use('/api/opportunities', opportunitiesRoutes);
app.use('/api/changes', changesRoutes);
app.use('/api/today', require('./routes/today.routes'));
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/paper-trade', paperTradeRoutes);
app.use('/api/attribution', attributionRoutes);
app.use('/api/paper', require('./routes/paper-portfolio.routes'));
app.use('/api', require('./routes/access.routes')); // /api/access/signup, /api/events
// Health check
app.get('/health', (req, res) => {
  const { isDemoMode: demo } = require('./config/kite.config');
  let snapshot = null;
  let operatingMode = 'unknown';
  try { operatingMode = demo() ? 'demo' : require('./config/kite.config').getKiteInstance() ? 'kite' : 'brokerless'; } catch (_) { /* mode discovery must not break health */ }
  try {
    const snap = require('./services/snapshot.service').getLatest();
    if (snap) snapshot = { date: snap.date, generatedAt: snap.generatedAt, symbols: Object.keys(snap.symbols || {}).length, failed: (snap.failed || []).length };
  } catch (_) { /* health must never throw */ }
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    mode: demo() ? 'demo' : 'live',
    operatingMode,
    profileAuth: require('./middleware/profile-auth').enabled(),
    snapshot,
    database: require('mongoose').connection.readyState === 1 ? 'connected' : process.env.MONGODB_URI ? 'unavailable' : 'not-configured',
    tickerConnected: tickerService.isConnected()
  });
});

// Production: serve the built React client from the same origin (SPA fallback for non-API paths)
const clientBuild = require('path').join(__dirname, '../client/build');
if (require('fs').existsSync(clientBuild)) {
  app.use(express.static(clientBuild));
  app.get(/^\/(?!api\/|health|socket\.io).*/, (req, res) => res.sendFile(require('path').join(clientBuild, 'index.html')));
}

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Error:', err);
  res.status(err.status || 500).json({
    error: {
      message: err.message || 'Internal server error',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    }
  });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);
  
  socket.on('subscribe', (instruments) => {
    logger.debug(`Client subscribed to ${Array.isArray(instruments) ? instruments.length : 0} instruments`);
    tickerService.addSubscription(socket.id, instruments);
  });
  
  socket.on('unsubscribe', (instruments) => {
    logger.debug(`Client unsubscribed from ${Array.isArray(instruments) ? instruments.length : 0} instruments`);
    tickerService.removeSubscription(socket.id, instruments);
  });
  
  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
    tickerService.removeClient(socket.id);
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    logger.info('HTTP server closed');
    tickerService.disconnect();
    strategyService.stop();
    vixService.stop();
    radarService.stop();
    scannerService.stop();
    heatmapService.stop();
    alertService.stop();
    process.exit(0);
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  logger.info(`HTTP listening on port ${PORT} after ${Date.now() - bootStarted}ms; client build ${require('fs').existsSync(clientBuild) ? 'available' : 'not built (development client uses port 3000)'}`);
  logger.info(`Environment: ${process.env.NODE_ENV}`);
  
  try {
    // Live mode with no Kite credentials = market-data-only validation environment (Yahoo daily data).
    // The broker-dependent engines would only spam errors, so they stay off.
    const brokerless = !isDemoMode() && !require('./config/kite.config').getKiteInstance();
    if (brokerless) {
      logger.warn('Broker-less live mode: ticker, strategy engine, radar, scanner and alerts are NOT started');
    } else {
      tickerService.connect();
      if (process.env.ENABLE_STRATEGY_ENGINE === 'true') strategyService.start().catch(err => logger.error('Strategy startup failed:', require('./utils/safe-error')(err)));
      else logger.info('Strategy engine disabled; opt in with ENABLE_STRATEGY_ENGINE=true');
    }

    // VIX monitoring (Yahoo-backed) and heatmap (Yahoo sector-index fallback) work without a broker
    vixService.start();
    heatmapService.start();
    if (!brokerless) {
      scannerService.start();
      applyMarketPolicy();
    }

    // Wire up cross-service dependencies
    scannerService.setRadarService(radarService);

    // Wire MorningBriefService with its dependencies
    morningBriefService.setVixService(vixService);
    morningBriefService.setHeatmapService(heatmapService);
    morningBriefService.setScannerService(scannerService);

    // Wire OpportunityService
    opportunityService.setScannerService(scannerService);
    evidenceService.setScannerService(scannerService);

    // Wire ChangeDetectionService
    changeDetectionService.setScannerService(scannerService);
    changeDetectionService.setEvidenceService(evidenceService);

    // Wire PortfolioIntelligenceService
    portfolioIntelligenceService.setEvidenceService(evidenceService);
    portfolioIntelligenceService.setScannerService(scannerService);
    changeDetectionService.takeSnapshot().catch(err =>
      logger.warn('[ChangeDetection] Initial snapshot failed:', err.message)
    );

    // Shared daily watchlist snapshot — 8:30 AM and 4:30 PM IST, Mon–Fri (+ once at startup if none today)
    const snapshotService = require('./services/snapshot.service');
    const runSnapshot = () => snapshotService.refresh().catch(err => logger.warn('[Snapshot] refresh failed:', err.message));
    cron.schedule('30 8,16 * * 1-5', runSnapshot, { timezone: 'Asia/Kolkata' });
    const latestSnap = snapshotService.getLatest();
    if (!latestSnap || latestSnap.date !== new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)) runSnapshot();

    // Daily backup of profiles/ -> data/backups/YYYY-MM-DD (keep 7) - 2:00 AM IST
    cron.schedule('0 2 * * *', () => {
      try {
        const fs = require('fs'); const path = require('path');
        const root = path.join(__dirname, '../data/backups');
        fs.mkdirSync(root, { recursive: true });
        fs.cpSync(fs.realpathSync(path.join(__dirname, '../profiles')), path.join(root, new Date().toISOString().slice(0, 10)), { recursive: true });
        fs.readdirSync(root).sort().slice(0, -7).forEach(d => fs.rmSync(path.join(root, d), { recursive: true, force: true }));
        logger.info('[Backup] profiles backed up');
      } catch (err) { logger.error('[Backup] failed:', err.message); }
    }, { timezone: 'Asia/Kolkata' });

    // Morning market brief — 9:00 AM IST, Mon–Fri
    if (process.env.ENABLE_TELEGRAM_BRIEF === 'true') cron.schedule('0 9 * * 1-5', async () => {
      logger.info('🌅 Running morning brief...');
      try {
        const results = await require('./services/profile-brief.service').sendAll();
        logger.info(`Morning brief: ${results.filter(r => r.sent).length}/${results.length} sent`);
      } catch (err) {
        logger.error('Morning brief error:', err.message);
      }
    }, { timezone: 'Asia/Kolkata' });

    logger.info('✅ All services started successfully');
    logger.info('📈 India VIX monitoring active (Kite Connect + NSE fallback)');
    logger.info('👥 Profile system ready');
    logger.info('📝 Paper trading available');
    logger.info('📱 Telegram notifications configured');
    logger.info('Order flow radar follows owner market policy');
    logger.info('🔍 Market scanner ready (with Watch Mode)');
    logger.info('🗺️  Sector heatmap active');
    logger.info('Alert evaluation follows owner market policy');
    logger.info('Telegram morning brief: ' + (process.env.ENABLE_TELEGRAM_BRIEF === 'true' ? 'enabled' : 'disabled'));
    logger.info('💡 Opportunity ranking engine active');
    logger.info('📡 Free market data (Yahoo Finance) — NIFTY, BANK NIFTY, VIX, 7 sector indices');
    
  } catch (error) {
    logger.error('Error starting services:', error);
  }
});

module.exports = { app, server, io };
