const fs = require('fs');
const path = require('path');
const service = require('../services/paper-portfolio.service');
const { PROFILES_DIR } = require('../utils/profile-paths');

const NAME_RE = /^[a-z0-9_-]{1,30}$/i;

const handler = (fn) => async (req, res) => {
  const profile = req.profile || req.query.profile || req.body?.profile || 'amol';
  if (!NAME_RE.test(profile) || !fs.existsSync(path.join(PROFILES_DIR, profile))) {
    return res.status(404).json({ success: false, message: 'Profile not found' });
  }
  try {
    res.json({ success: true, ...(await fn(profile, req)) });
  } catch (err) {
    res.status(err.status || 500).json({ success: false, message: err.message });
  }
};

exports.portfolio = handler(async (p) => ({ data: await service.portfolio(p) }));
exports.open = handler(async (p, req) => ({ trade: await service.open(p, req.body || {}) }));
exports.close = handler(async (p, req) => ({ trade: await service.close(p, req.params.id, req.body || {}) }));
exports.edit = handler(async (p, req) => ({ trade: await service.edit(p, req.params.id, req.body || {}) }));
exports.remove = handler(async (p, req) => { await service.remove(p, req.params.id); return {}; });
