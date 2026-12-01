const express = require('express');
const router  = express.Router();
const { getAttribution, getOutcomes } = require('../controllers/attribution.controller');

router.get('/', getAttribution);
router.get('/outcomes', getOutcomes);

module.exports = router;
