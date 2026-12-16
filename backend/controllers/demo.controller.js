const { isDemoMode, setDemoModeOverride, getDemoModeOverride } = require('../config/kite.config');
const memoryStore = require('../services/memory-store.service');
const logger = require('../utils/logger');

exports.getMode = (req, res) => {
  const operator=require('../middleware/owner-auth').isOwner(req);
  res.json({success:true,enabled:isDemoMode(),operator,
    locked:process.env.LOCK_DEMO_MODE==='true'||!operator&&require('../middleware/profile-auth').enabled()});
};

exports.setMode = (req, res) => {
  if (process.env.LOCK_DEMO_MODE === 'true') {
    return res.status(403).json({ success: false, error: 'Mode is fixed on this server.' });
  }
  const { enabled } = req.body;
  if (typeof enabled !== 'boolean') {
    return res.status(400).json({ success: false, error: '`enabled` must be a boolean' });
  }

  setDemoModeOverride(enabled);

  // Sample and real data must never mix: wipe the in-memory store, then seed only for demo.
  try {
    memoryStore.reset();
    if (enabled) require('../services/demo-seed.service')();
  } catch (err) {
    logger.warn('Could not reset data store on mode switch:', err.message);
  }

  // Drop every cache / feed that was built in the previous mode.
  const { tickerService, scannerService, heatmapService } = req.app.locals;
  try {
    if (enabled || process.env.ENABLE_LEGACY_BROKER === 'true') tickerService?.switchMode();
    else tickerService?.disconnect();
    req.app.locals.applyMarketPolicy?.();
    scannerService?.switchMode();
    require('../services/opportunity.service')._cache = null;
    require('../services/evidence.service')._cache.clear();
    const changes = require('../services/change-detection.service');
    changes._snapshot.clear();
    changes._snapshotAt = null;
    changes.takeSnapshot().catch(() => {});
    if (heatmapService) { heatmapService.sectorData = {}; heatmapService.error = null; heatmapService.update().catch(() => {}); }
    require('../services/free-market-data.service').invalidateCache();
  } catch (err) {
    logger.warn('Mode-switch cleanup error:', err.message);
  }

  res.json({ success: true, enabled });
};
