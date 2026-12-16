const express = require('express');
const router = express.Router();
const controller = require('../controllers/portfolio.controller');

router.get('/intelligence', controller.analyze);
router.get('/holdings', controller.getHoldings);
router.post('/holdings', controller.saveHolding);
router.delete('/holdings/:symbol', controller.deleteHolding);

router.post('/holdings/preview',controller.csv);
router.post('/holdings/import',controller.csv);
module.exports = router;
