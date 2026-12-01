const express = require('express');
const router = express.Router();
const controller = require('../controllers/portfolio.controller');

router.get('/intelligence', controller.analyze);
router.get('/holdings', controller.getHoldings);
router.post('/holdings', controller.saveHolding);
router.delete('/holdings/:symbol', controller.deleteHolding);

module.exports = router;
