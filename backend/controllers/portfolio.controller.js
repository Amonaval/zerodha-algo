const fs = require('fs');
const path = require('path');
const portfolioIntelligenceService = require('../services/portfolio-intelligence.service');
const { PROFILES_DIR } = require('../utils/profile-paths');

const NAME_RE = /^[a-z0-9_-]{1,30}$/i;
const SYMBOL_RE = /^[A-Z0-9&-]{1,20}$/;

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
  res.json({ success: true, holdings: portfolioIntelligenceService.getHoldings(profile).map(row=>({...row,revision:portfolioIntelligenceService.holdingRevision(row)})) });
};

// Add or edit (same symbol replaces the existing row)
exports.saveHolding = async (req, res) => {
  const profile = profileOf(req, res); if (!profile) return;
  const symbol = String(req.body?.symbol || '').trim().toUpperCase().replace(/\.NS$/, '');
  const qty = Number(req.body?.qty);
  const avgPrice = Number(req.body?.avgPrice);
  if (!SYMBOL_RE.test(symbol)) return res.status(400).json({ success: false, message: 'Invalid symbol' });
  try{
    const {decimal}=require('../workspace/contract');
    decimal(String(req.body?.qty)); decimal(String(req.body?.avgPrice));
  }catch{return res.status(400).json({success:false,message:'Enter positive quantities and prices with at most four decimal places.'});}
  if (!Number.isFinite(avgPrice) || avgPrice <= 0) return res.status(400).json({ success: false, message: 'Average price must be above 0' });
  try {
    const holdings=await portfolioIntelligenceService.upsertHolding(profile, symbol, qty, avgPrice,req.body?.revision??null);
    res.json({success:true,holdings:holdings.map(row=>({...row,revision:portfolioIntelligenceService.holdingRevision(row)}))});
  } catch (err) {
    if (err.notFound) return res.status(404).json({ success: false, message: `${symbol} was not found on NSE` });
    res.status(err.status || 500).json({ success: false, message: err.status ? err.message : 'Could not save holding' });
  }
};

exports.deleteHolding = (req, res) => {
  const profile = profileOf(req, res); if (!profile) return;
  const holdings=portfolioIntelligenceService.removeHolding(profile, String(req.params.symbol || '').toUpperCase(),req.query.revision);
  res.json({success:true,holdings:holdings.map(row=>({...row,revision:portfolioIntelligenceService.holdingRevision(row)}))});
};

// Validate and commit in one synchronous critical section. No provider I/O.
exports.csv = (req,res) => {
  const owner=profileOf(req,res);
  if(!owner)return;
  const {parseCsv}=require('../workspace/csv');
  const {checkRows}=require('../workspace/csv-rows.mjs');
  const {isDemoMode}=require('../config/kite.config');
  if(req.body.mode!==(isDemoMode()?'demo':'live'))return res.status(409).json({code:'mode_changed'});
  try{
    const current=portfolioIntelligenceService.getHoldings(owner);
    const preview=checkRows(parseCsv(req.body.csv),current,50);
    if(req.path==='/holdings/preview')return res.json(preview);
    if(!preview.canImport||preview.digest!==req.body.digest)return res.status(409).json({code:'preview_conflict'});
    const added=preview.rows.map(row=>({symbol:row.symbol,qty:Number(row.quantity),avgPrice:Number(row.avgPrice),
      revision:require('node:crypto').randomUUID(),source:'csv'}));
    portfolioIntelligenceService._saveHoldings(owner,[...current,...added]);
    res.json({imported:added.length});
  }catch(error){res.status(error.status||500).json({code:error.status?error.code:'unavailable'});}
};
