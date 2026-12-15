const fs = require('fs');
const path = require('path');
const portfolioIntelligenceService = require('../services/portfolio-intelligence.service');
const { PROFILES_DIR } = require('../utils/profile-paths');

const NAME_RE = /^[a-z0-9_-]{1,30}$/i;
const SYMBOL_RE = /^[A-Z0-9&-]{1,20}$/;
const MAX_HOLDINGS = 50;

function profileOf(req, res) {
  const profile = req.profile || req.query.profile || req.body?.profile || 'amol';
  if (!NAME_RE.test(profile) || !fs.existsSync(path.join(PROFILES_DIR, profile))) {
    res.status(404).json({ success: false, message: 'Profile not found' });
    return null;
  }
  return profile;
}

exports.analyze = async (req, res) => {
  try {
    const profile = profileOf(req, res); if (!profile) return;
    const data = await portfolioIntelligenceService.analyze(profile);
    res.json({ success: true, data });
  } catch (err) {
    console.error('Portfolio intelligence error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getHoldings = (req, res) => {
  const profile = profileOf(req, res); if (!profile) return;
  res.json({ success: true, holdings: portfolioIntelligenceService.getHoldings(profile) });
};

// Add or edit (same symbol replaces the existing row)
exports.saveHolding = async (req, res) => {
  const profile = profileOf(req, res); if (!profile) return;
  const symbol = String(req.body?.symbol || '').trim().toUpperCase().replace(/\.NS$/, '');
  const qty = Number(req.body?.qty);
  const avgPrice = Number(req.body?.avgPrice);
  if (!SYMBOL_RE.test(symbol)) return res.status(400).json({ success: false, message: 'Invalid symbol' });
  if (!Number.isInteger(qty) || qty <= 0) return res.status(400).json({ success: false, message: 'Quantity must be a whole number above 0' });
  if (!Number.isFinite(avgPrice) || avgPrice <= 0) return res.status(400).json({ success: false, message: 'Average price must be above 0' });
  const existing = portfolioIntelligenceService.getHoldings(profile);
  if (!existing.some(h => h.symbol === symbol) && existing.length >= MAX_HOLDINGS) {
    return res.status(400).json({ success: false, message: `Limited to ${MAX_HOLDINGS} holdings` });
  }
  try {
    await portfolioIntelligenceService.upsertHolding(profile, symbol, qty, avgPrice);
    res.json({ success: true, holdings: portfolioIntelligenceService.getHoldings(profile) });
  } catch (err) {
    if (err.notFound) return res.status(404).json({ success: false, message: `${symbol} was not found on NSE` });
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteHolding = (req, res) => {
  const profile = profileOf(req, res); if (!profile) return;
  portfolioIntelligenceService.removeHolding(profile, String(req.params.symbol || '').toUpperCase());
  res.json({ success: true, holdings: portfolioIntelligenceService.getHoldings(profile) });
};
