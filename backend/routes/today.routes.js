const express = require('express');
const router = express.Router();
const todayService = require('../services/today.service');

const NAME_RE = /^[a-z0-9_-]{1,30}$/i;

router.get('/', async (req, res) => {
  const profile = String(req.profile || req.query.profile || 'amol');
  if (!NAME_RE.test(profile)) return res.status(400).json({ success: false, message: 'Invalid profile' });
  try { res.json({ success: true, data: await todayService.getToday(profile) }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Preview the per-profile Telegram brief (no message is sent)
router.get('/brief-preview', async (req, res) => {
  const profile = String(req.profile || req.query.profile || 'amol');
  if (!NAME_RE.test(profile)) return res.status(400).json({ success: false, message: 'Invalid profile' });
  try { res.json({ success: true, data: await require('../services/profile-brief.service').previewFor(profile) }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
