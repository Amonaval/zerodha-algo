/**
 * TodayService — joins what the TODAY screen needs into one response:
 *   market context (morning brief) + the user's watchlist diffed against the prior
 *   close (from the shared snapshot) + top research-priority candidates.
 *
 * "Needs attention" = a HIGH or MEDIUM categorical change since the previous close.
 * LOW changes stay attached to the stock but never surface it on their own.
 */
const fs = require('fs');
const logger = require('../utils/logger');
const snapshotService = require('./snapshot.service');
const morningBriefService = require('./morning-brief.service');
const opportunityService = require('./opportunity.service');
const { significanceFor, buildDetail } = require('./change-detection.service');

const { expectedClose, classify } = require('../utils/today-coverage');
const { isDemoMode } = require('../config/kite.config');
const SIG_ORDER = { high: 0, medium: 1, low: 2 };
const DIMENSIONS = [
  ['rsi_zone', 'rsiZone'], ['trend_bias', 'trendBias'], ['macd_flip', 'macdBias'],
  ['volume_band', 'volumeBand'], // VWAP is intraday-only; never a daily change dimension
];

function readWatchlist(name) {
  try { return JSON.parse(fs.readFileSync(require('../utils/profile-paths').watchlistFile(name), 'utf8')).default || []; }
  catch (_) { return []; }
}

function diffEntry(entry) {
  if (!entry.prevState) return [];
  const events = [];
  for (const [changeType, key] of DIMENSIONS) {
    const from = entry.prevState[key];
    const to = entry.state?.[key];
    if (!from || !to || from === 'unknown' || to === 'unknown' || from === to) continue;
    events.push({
      changeType, from, to,
      significance: significanceFor(changeType, from, to),
      detail: buildDetail(entry.symbol, changeType, from, to, entry.price),
    });
  }
  return events.sort((a, b) => SIG_ORDER[a.significance] - SIG_ORDER[b.significance]);
}

class TodayService {
  async getToday(profile) {
    const symbols = readWatchlist(profile);
    const snap = snapshotService.getLatest();
    // Snapshots written before prevState existed can't be diffed — refresh once.
    if (symbols.some(s => snap?.symbols?.[s]?.state && !snap.symbols[s].prevState)) {
      // Do not block a read on a network refresh of every watchlist.
      snapshotService.refresh(symbols).catch(err => logger.warn('[Today] refresh failed:', require('../utils/safe-error')(err)));
    }

    const needAttention = [];
    const unchanged = [];
    const pending = [];
    const coverage = [];
    const expected = expectedClose();
    for (const symbol of symbols) {
      const entry = snap?.symbols?.[symbol];
      const status = classify(symbol, entry, snap, expected, isDemoMode());
      coverage.push(status);
      if (status.comparison !== 'comparable') { pending.push(symbol); continue; }
      const events = diffEntry(entry);
      const material = events.filter(e => e.significance !== 'low');
      status.comparison = material.length ? 'material' : 'no-material';
      if (!material.length) { unchanged.push(symbol); continue; }
      needAttention.push({
        symbol, sector: entry.sector, price: entry.price, changePct: entry.changePct,
        events, summary: entry.summary, signals: (entry.signals || []).slice(0, 4),
        asOf: entry.candleDate, previousAsOf: entry.prevCandleDate, source: entry.source,
      });
    }
    needAttention.sort((a, b) => SIG_ORDER[a.events[0].significance] - SIG_ORDER[b.events[0].significance]);

    // Optional context must not block the cached watchlist response for long.
    const [market, research] = await Promise.all([this._within(this._market(), null), this._within(this._research(symbols), null)]);
    const complete = symbols.length > 0 && pending.length === 0;
    return {
      profile,
      watchlistCount: symbols.length,
      needAttention, unchanged, pending, coverage, complete, expectedClose: expected,
      marketAvailable: !!market, researchAvailable: research !== null,
      unchangedCount: unchanged.length,
      asOf: snap?.symbols ? this._latestDate(symbols, snap, 'candleDate') : null,
      previousAsOf: snap?.symbols ? this._latestDate(symbols, snap, 'prevCandleDate') : null,
      snapshot: snap ? { date: snap.date, generatedAt: snap.generatedAt } : null,
      freshness: { stale: pending.length > 0, reason: pending.length ? 'Some stocks are unavailable, delayed or lack comparable closes. See per-stock coverage.' : null, expectedClose: expected, calendar: 'weekdays-only' },
      market, research: research || [],
    };
  }

  async _within(work, fallback) {
    let timer;
    try { return await Promise.race([work,new Promise(resolve=>{timer=setTimeout(()=>resolve(fallback),2500);})]); }
    finally { clearTimeout(timer); }
  }

  _latestDate(symbols, snap, field) {
    const dates = symbols.map(s => snap.symbols[s]?.[field]).filter(Boolean).sort();
    return dates.length ? dates[dates.length - 1] : null;
  }

  async _market() {
    try {
      const b = await morningBriefService.assembleBrief({ includeScans: false });
      return {
        nifty: b.nifty, bankNifty: b.bankNifty, regime: b.regime, marketSentiment: b.marketSentiment,
        dataSource: b.dataSource, marketDataSource: b.marketDataSource, generatedAt: b.generatedAt,
      };
    } catch (err) { logger.warn(`[Today] market context failed: ${err.message}`); return null; }
  }

  async _research(watched) {
    if(!isDemoMode())return []; // Never include the operator's Kite scanner in a personal brief.
    try {
      const { opportunities = [] } = await opportunityService.getRankedOpportunities();
      const mine = new Set(watched);
      return opportunities.filter(o => !mine.has(o.symbol)).slice(0, 3).map(o => ({
        symbol: o.symbol, score: o.totalScore,
        reasons: Object.values(o.breakdown || {}).filter(f => f.score / f.max >= 0.6).map(f => f.reason).slice(0, 2),
      }));
    } catch (err) { logger.warn(`[Today] research candidates failed: ${err.message}`); return []; }
  }
}

module.exports = new TodayService();
module.exports.diffEntry = diffEntry;
