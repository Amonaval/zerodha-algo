const { isDemoMode } = require('../config/kite.config');
const { computeMarketState } = require('../utils/market-state');
const { SECTOR_MAP } = require('../config/sector-mapping');
const fs = require('fs');
const { holdingsFile } = require('../utils/profile-paths');
const { captureDataMode, assertDataMode } = require('../utils/data-mode');
const MAX_HOLDINGS = 50;
const snapshotService = require('./snapshot.service');
const {analyzePortfolio} = require('../utils/portfolio-model.mjs');

// ── Service ────────────────────────────────────────────────────────────────

class PortfolioIntelligenceService {
  // ── Holdings (user-entered; demo mode uses a separate sample file) ─────────

  getHoldings(profileName) {
    try {
      const holdings = JSON.parse(fs.readFileSync(holdingsFile(profileName), 'utf8'));
      if (!Array.isArray(holdings)) throw new Error('Invalid holdings');
      return holdings;
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw Object.assign(new Error('Holdings data unavailable; no changes saved'), { status: 500 });
    }
  }

  _saveHoldings(profileName, holdings) {
    const file = holdingsFile(profileName);
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(holdings, null, 2));
    fs.renameSync(`${file}.tmp`, file);
  }

  /** Add or edit (same symbol replaces). */
  async upsertHolding(profileName, symbol, qty, avgPrice, revision) {
    const scope = captureDataMode();
    try { await snapshotService.ensureSymbol(symbol); }
    catch (err) { assertDataMode(scope); throw err; }
    assertDataMode(scope);
    const existing = this.getHoldings(profileName);
    const prior=existing.find(row=>row.symbol===symbol);
    if(revision!==undefined && revision!==(prior?holdingRevision(prior):null))throw Object.assign(Error('conflict'),{status:409});
    if (!existing.some(h => h.symbol === symbol) && existing.length >= MAX_HOLDINGS)
      throw Object.assign(new Error(`Limited to ${MAX_HOLDINGS} holdings`), { status: 400 });
    const holdings = existing.filter(h => h.symbol !== symbol);
    holdings.push({ symbol, qty, avgPrice, revision:require('node:crypto').randomUUID() });
    this._saveHoldings(profileName, holdings);
    return holdings;
  }

  removeHolding(profileName, symbol,revision) {
    const current=this.getHoldings(profileName);
    const row=current.find(h=>h.symbol===symbol);
    if(revision!==undefined&&(!row||revision!==holdingRevision(row)))throw Object.assign(Error('conflict'),{status:409});
    const holdings=current.filter(h => h.symbol !== symbol);
    this._saveHoldings(profileName, holdings);
    return holdings;
  }

  async analyze(profileName = 'amol') {
    const holdingsIn = this.getHoldings(profileName);
    if (!holdingsIn.length) return this._emptyResponse(profileName);
    const snap = snapshotService.getLatest();

    // ── 2. For each holding, compute health ───────────────────────────────
    const usable=Object.values(snap?.symbols||{}).filter(row=>typeof row?.candleDate==='string'&&Number.isFinite(row.price)&&row.price>0&&!snap?.failed?.includes(row.symbol)&&!snap?.invalid?.includes(row.symbol));
    const session=usable.map(row=>row.candleDate).sort().at(-1)??null;
    const stocks=usable.filter(row=>row.candleDate===session).map(row=>({
      symbol:row.symbol,close:String(row.price),sector:SECTOR_MAP[row.symbol]||'Unknown',
      evidence:{...row,state:computeMarketState(row.symbol,row.technicals,row.price)}
    }));
    return analyzePortfolio(holdingsIn.map(h=>({symbol:h.symbol,quantity:String(h.qty),avgPrice:String(h.avgPrice)})),
      {session,synthetic:isDemoMode(),stale:!isDemoMode()&&session!==require('../utils/today-coverage').expectedClose(),stocks});
  }

  _emptyResponse(profileName) {
    return {
      holdings: [],
      sectors: [],
      correlations: [],
      summary: {
        URGENT: 0, WATCH: 0, REVIEW: 0, HOLD: 0,
        totalHoldings: 0,
        portfolioValue: 0,
        totalPnL: 0,
        totalPnLPct: 0,
        topRisk: null,
        dataSource: isDemoMode() ? 'demo' : 'live',
        note: 'No holdings yet — add the stocks you own.',
      },
    };
  }
}

function holdingRevision(row){
  return row.revision||require('node:crypto').createHash('sha256').update(JSON.stringify(row)).digest('hex');
}
module.exports = new PortfolioIntelligenceService();
module.exports.holdingRevision=holdingRevision;
