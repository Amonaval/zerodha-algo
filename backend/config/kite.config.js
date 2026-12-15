const KiteConnect = require('kiteconnect').KiteConnect;
const logger = require('../utils/logger');

const kiteConfig = {
  apiKey: process.env.KITE_API_KEY,
  apiSecret: process.env.KITE_API_SECRET,
  accessToken: process.env.KITE_ACCESS_TOKEN,
  demoMode: process.env.DEMO_MODE === 'true',
  demoModeDb: process.env.DEMO_MODE_DB === 'true'
};

// Store Kite instance globally
let kiteInstance = null;

// Validate configuration
const validateConfig = () => {
  if (kiteConfig.demoMode) {
    logger.warn('⚠️  DEMO MODE ENABLED - Using mock data instead of real Kite API');
    return true;
  }

  if (!kiteConfig.apiKey) {
    throw new Error('KITE_API_KEY is not defined in environment variables');
  }
  if (!kiteConfig.apiSecret) {
    throw new Error('KITE_API_SECRET is not defined in environment variables');
  }
  if (!kiteConfig.accessToken) {
    logger.warn('⚠️  KITE_ACCESS_TOKEN not set. Will attempt to load from saved token file.');
  }
  return true;
};

// Initialize Kite Connect instance
const getKiteInstance = () => {
  if (process.env.ENABLE_LEGACY_BROKER !== 'true') return null;
  if (kiteConfig.demoMode) {
    logger.info('Using mock Kite service (DEMO MODE)');
    return null; // Will be handled by mock service
  }

  if (kiteInstance) {
    return kiteInstance;
  }

  // Live mode without broker credentials = "market-data-only" (Yahoo daily data): the validation
  // environment for real users runs this way. Kite-dependent features degrade; they never crash boot.
  if (!kiteConfig.apiKey || !kiteConfig.apiSecret) {
    if (!kiteConfig._warnedNoKite) { kiteConfig._warnedNoKite = true; logger.warn('No Kite credentials - running live mode WITHOUT a broker (Yahoo daily data only; Kite features unavailable)'); }
    return null;
  }

  validateConfig();
  kiteInstance = new KiteConnect({
    api_key: kiteConfig.apiKey,
    // Do not dump broker requests or quote payloads, even in development.
    debug: false
  });
  
  if (kiteConfig.accessToken) {
    kiteInstance.setAccessToken(kiteConfig.accessToken);
    logger.info('✅ Access token set from environment variable');
  }
  
  return kiteInstance;
};

// Set access token dynamically (called after loading from file or generating new one)
const setAccessToken = (accessToken) => {
  kiteConfig.accessToken = accessToken;
  
  if (kiteConfig.demoMode) {
    return;
  }
  
  const kite = getKiteInstance();
  if (kite) {
    kite.setAccessToken(accessToken);
    logger.info('✅ Access token updated in Kite instance');
  }
};



// Runtime override — null means "use env vars", true/false overrides both flags
let runtimeDemoOverride = null;
let dataModeGeneration = 0;

// Switching to demo may force the in-memory store; switching to live never forces MongoDB on.
const isDemoMode    = () => runtimeDemoOverride !== null ? runtimeDemoOverride : kiteConfig.demoMode;
const isDemoModeDb = () => isDemoMode() || kiteConfig.demoModeDb;

/**
 * Flip demo mode at runtime (called by the AppBar toggle).
 * Also updates kiteConfig so getKiteInstance() returns null in demo mode.
 */
const setDemoModeOverride = (enabled) => {
  if (isDemoMode() !== enabled) dataModeGeneration += 1;
  runtimeDemoOverride = enabled;
  logger.info(`🔄 Demo mode ${enabled ? 'ENABLED' : 'DISABLED'} via runtime toggle`);
};

const getDemoModeOverride = () => runtimeDemoOverride;

module.exports = {
  kiteConfig,
  getKiteInstance,
  setAccessToken,
  validateConfig,
  isDemoMode,
  isDemoModeDb,
  setDemoModeOverride,
  getDemoModeOverride,
  getDataModeGeneration: () => dataModeGeneration
};
