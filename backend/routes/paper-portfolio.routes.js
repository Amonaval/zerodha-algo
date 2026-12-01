const express = require('express');
const router = express.Router();
const c = require('../controllers/paper-portfolio.controller');

router.get('/portfolio', c.portfolio);
router.post('/trades', c.open);
router.put('/trades/:id', c.edit);
router.post('/trades/:id/close', c.close);
router.delete('/trades/:id', c.remove);

module.exports = router;
