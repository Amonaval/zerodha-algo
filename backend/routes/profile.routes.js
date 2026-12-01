// Profile Routes

const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profile.controller');
const watchlist = require('../controllers/watchlist.controller');

// Static routes MUST come before parameterized /:name routes or Express matches them as profile names

// Default strategies library
router.get('/library/strategies', profileController.getDefaultStrategies);

// Telegram test (static path)
router.post('/telegram/test', profileController.testTelegram);

// Profile management
router.post('/', profileController.createProfile);
router.get('/', profileController.listProfiles);
router.get('/:name', profileController.loadProfile);
router.put('/:name', profileController.updateProfile);
router.delete('/:name', profileController.deleteProfile);

// Strategies
router.get('/:name/strategies', profileController.getStrategies);
router.post('/:name/strategies', profileController.addStrategy);
router.post('/:name/strategies/adopt', profileController.adoptStrategy);

// Watchlist (single default list per profile)
router.get('/:name/watchlist', watchlist.get);
router.post('/:name/watchlist', watchlist.add);
router.delete('/:name/watchlist/:symbol', watchlist.remove);

// Trades
router.get('/:name/trades', profileController.getTrades);

// Statistics
router.get('/:name/statistics', profileController.getStatistics);

// Import/Export
router.get('/:name/export', profileController.exportProfile);
router.post('/:name/import', profileController.importProfile);

module.exports = router;
