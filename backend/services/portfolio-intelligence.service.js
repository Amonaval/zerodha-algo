const { isDemoMode } = require('../config/kite.config');
const { computeMarketState } = require('../utils/market-state');
const { SECTOR_MAP } = require('../config/sector-mapping');
const fs = require('fs');
const { holdingsFile } = require('../utils/profile-paths');
const { captureDataMode, assertDataMode } = require('../utils/data-mode');
const MAX_HOLDINGS = 50;
const snapshotService = require('./snapshot.service');
const logger = require('../utils/logger');

// ── Helpers ────────────────────────────────────────────────────────────────

const { alignedReturnCorrelation } = require('../utils/portfolio-returns');

function deriveHealth(marketState, pnlPct, technicals) {
  const { rsiZone, trendBias, macdBias } = marketState;
  const signals = [], riskFlags = [];

  if (technicals.rsi !== null && technicals.rsi !== undefined) {
    const r = technicals.rsi;
    if (rsiZone === 'overbought')       riskFlags.push(`RSI ${r.toFixed(1)} — overbought (research cue)`);
    else if (rsiZone === 'extreme_oversold') riskFlags.push(`RSI ${r.toFixed(1)} — extreme oversold`);
    else if (rsiZone === 'oversold')    riskFlags.push(`RSI ${r.toFixed(1)} — oversold`);
    else if (rsiZone === 'momentum' || rsiZone === 'strong') signals.push(`RSI ${r.toFixed(1)} — ${rsiZone} zone`);
    else signals.push(`RSI ${r.toFixed(1)} — building`);
  }

  if (trendBias === 'uptrend')      signals.push('Uptrend intact (above SMA20 & SMA50)');
  else if (trendBias === 'above_sma20') signals.push('Above SMA20');
  else if (trendBias === 'downtrend')   riskFlags.push('Downtrend — price below SMA20 & SMA50');
  else                                  riskFlags.push('Below SMA20');

  if (macdBias === 'bullish') signals.push('MACD bullish');
  else                        riskFlags.push('MACD bearish');

  if (pnlPct > 5)        signals.push(`In profit +${pnlPct.toFixed(1)}%`);
  else if (pnlPct < -5)  riskFlags.push(`Significant loss ${pnlPct.toFixed(1)}%`);

  const urgent = (
    (rsiZone === 'extreme_oversold' && trendBias === 'downtrend') ||
    (rsiZone === 'overbought'       && trendBias === 'downtrend') ||
    pnlPct < -8
  );
  const watch = !urgent && (
    rsiZone === 'overbought' || rsiZone === 'oversold' || rsiZone === 'extreme_oversold' ||
    trendBias === 'downtrend' || pnlPct < -3
  );
  const review = !urgent && !watch && (
    (trendBias === 'below_sma20' && macdBias === 'bearish') || pnlPct < 0
  );

  let health, healthReason;
  if (urgent) {
    health = 'URGENT';
    healthReason = riskFlags[0] || 'Multiple risk factors — review immediately';
  } else if (watch) {
    health = 'WATCH';
    healthReason = riskFlags[0] || 'Potential risk — monitor closely';
  } else if (review) {
    health = 'REVIEW';
    healthReason = 'Mixed signals — review before adding to position';
  } else {
    health = 'HOLD';
    healthReason = signals[0] ? `${signals[0]} — technical observation, not an investment decision` : 'Setup looks intact';
  }

  return { health, healthReason, signals, riskFlags };
}

// ── Service ────────────────────────────────────────────────────────────────

class PortfolioIntelligenceService {
  constructor() {
    this.evidenceService = null;
    this.scannerService  = null;
    this._cache    = null;
    this._cacheTTL = 90 * 1000; // 90 seconds
    this._cacheTs  = 0;
  }

  setEvidenceService(e) { this.evidenceService = e; }
  setScannerService(s)  { this.scannerService  = s; }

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
  async upsertHolding(profileName, symbol, qty, avgPrice) {
    const scope = captureDataMode();
    try { await snapshotService.ensureSymbol(symbol); }
    catch (err) { assertDataMode(scope); throw err; }
    assertDataMode(scope);
    const existing = this.getHoldings(profileName);
    if (!existing.some(h => h.symbol === symbol) && existing.length >= MAX_HOLDINGS)
      throw Object.assign(new Error(`Limited to ${MAX_HOLDINGS} holdings`), { status: 400 });
    const holdings = existing.filter(h => h.symbol !== symbol);
    holdings.push({ symbol, qty, avgPrice });
    this._saveHoldings(profileName, holdings);
    return holdings;
  }

  removeHolding(profileName, symbol) {
    const holdings=this.getHoldings(profileName).filter(h => h.symbol !== symbol);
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
    const holdings = holdingsIn.map(h => this._analyzeHolding(h, snap, session));
    const priced=holdings.filter(h=>h.currentValue!==null);
    const complete=priced.length===holdings.length;

    // ── 3. Sector concentration ───────────────────────────────────────────
    const coveredValue = priced.reduce((s,h)=>s+h.currentValue,0);
    const totalValue = complete ? coveredValue : null;
    const sectorMap  = {};
    for (const h of priced) {
      const sec = h.sector;
      if (!sectorMap[sec]) sectorMap[sec] = { sector: sec, symbols: [], totalValue: 0 };
      sectorMap[sec].symbols.push(h.symbol);
      sectorMap[sec].totalValue += h.currentValue;
    }
    const sectors = (complete&&coveredValue>0?Object.values(sectorMap):[]).map(s => {
      const alloc = Math.round((s.totalValue / totalValue) * 1000) / 10;
      return {
        sector:       s.sector,
        holdingCount: s.symbols.length,
        allocation:   alloc,
        allocRisk:    alloc >= 40 ? 'HIGH' : alloc >= 25 ? 'MEDIUM' : 'LOW',
        symbols:      s.symbols,
      };
    }).sort((a, b) => b.allocation - a.allocation);

    // ── 4. Pairwise correlations ──────────────────────────────────────────
    const symbols = holdings.map(h => h.symbol);
    const priceHistories = this._getPriceHistories(symbols,snap);
    const correlations = this._computeCorrelations(symbols, priceHistories);

    // ── 5. Summary ────────────────────────────────────────────────────────
    const counts = { URGENT: 0, WATCH: 0, REVIEW: 0, HOLD: 0 };
    for (const h of holdings) counts[h.health] = (counts[h.health] || 0) + 1;
    const totalPnL = complete?holdings.reduce((s,h)=>s+h.pnlAbs,0):null;
    const totalPnLPct = complete&&totalValue-totalPnL>0?Math.round((totalPnL/(totalValue-totalPnL))*10000)/100:null;

    const urgentHoldings = holdings.filter(h => h.health === 'URGENT');
    const watchHoldings  = holdings.filter(h => h.health === 'WATCH');
    const topRisk = urgentHoldings[0]?.healthReason || watchHoldings[0]?.healthReason || null;

    return {
      holdings,
      sectors,
      correlations,
      summary: {
        ...counts,
        totalHoldings: holdings.length,
        portfolioValue: totalValue===null?null:Math.round(totalValue),
        totalPnL: totalPnL===null?null:Math.round(totalPnL),
        pricedHoldings:priced.length,coveredValue:Math.round(coveredValue),valuationSession:session,
        totalPnLPct,
        topRisk,
        dataSource: isDemoMode() ? 'demo' : 'live',
      },
    };
  }

  _analyzeHolding(h, snap, session) {
    const symbol     = h.symbol;
    const qty        = h.qty;
    const entryPrice = h.avgPrice;
    const sector     = SECTOR_MAP[symbol] || 'Unknown';
    const entry      = snap?.symbols?.[symbol];

    if (!entry||!Number.isFinite(entry.price)||entry.price<=0||!session||entry.candleDate!==session||snap?.failed?.includes(symbol)||snap?.invalid?.includes(symbol)) {
      return {
        symbol, sector, qty, entryPrice, currentPrice: null,
        pnlAbs: null, pnlPct: null, currentValue: null,
        health: 'REVIEW', healthReason: 'No market data yet for this stock — it will appear after the next update',
        signals: [], riskFlags: [], noData: true,
        marketState: null,
      };
    }
    const currentPrice = entry.price;
    const technicals   = entry.technicals || {};

    const pnlAbs    = Math.round((currentPrice - entryPrice) * qty * 100) / 100;
    const pnlPct    = entryPrice > 0 ? Math.round(((currentPrice - entryPrice) / entryPrice) * 10000) / 100 : 0;
    const currentValue = currentPrice * qty;

    const marketState = computeMarketState(symbol, technicals, currentPrice);
    const { health, healthReason, signals, riskFlags } = deriveHealth(marketState, pnlPct, technicals);

    return {
      symbol, sector, qty, entryPrice, currentPrice,
      pnlAbs, pnlPct, currentValue,
      health, healthReason, signals, riskFlags, marketState,
    };
  }

  _getPriceHistories(symbols,snapshot) {
    // Existing scanner ticks lack synchronized dated intervals. Only explicitly
    // comparable history (currently synthetic) can support a correlation.
    const histories={};
    for(const sym of symbols)histories[sym]=snapshot?.symbols?.[sym]?.returnHistory||[];
    return histories;
  }

  _computeCorrelations(symbols, histories) {
    const corrs = [];
    for (let i = 0; i < symbols.length; i++) {
      for (let j = i + 1; j < symbols.length; j++) {
        const a = symbols[i], b = symbols[j];
        const result=alignedReturnCorrelation(histories[a],histories[b]);
        if(!result)continue;
        const {r,samples}=result;
        const absR = Math.abs(r);
        const risk = absR >= 0.7 ? 'HIGH' : absR >= 0.4 ? 'MODERATE' : 'LOW';
        if (risk !== 'LOW') {
          corrs.push({
            symbolA: a, symbolB: b,
            r,samples,
            risk,
            note: `${risk === 'HIGH' ? 'Highly' : 'Moderately'} correlated — ${!SECTOR_MAP[a]||!SECTOR_MAP[b]?'sector unknown':SECTOR_MAP[a]===SECTOR_MAP[b]?'same sector ('+SECTOR_MAP[a]+')':'cross-sector'}`,
          });
        }
      }
    }
    return corrs.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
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

module.exports = new PortfolioIntelligenceService();
