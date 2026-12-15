/**
 * TodayService — joins what the TODAY screen needs into one response:
 *   market context (morning brief) + the user's watchlist diffed against the prior
 *   close (from the shared snapshot) + top research-priority candidates.
 *
 * "Needs attention" = a HIGH or MEDIUM categorical change since the previous close.
 * LOW changes stay attached to the stock but never surface it on their own.
 */
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const snapshotService = require('./snapshot.service');
const morningBriefService = require('./morning-brief.service');
const opportunityService = require('./opportunity.service');
const { significanceFor, buildDetail } = require('./change-detection.service');

const PROFILES_DIR = path.join(__dirname, '../../profiles');
const SIG_ORDER = { high: 0, medium: 1, low: 2 };
const DIMENSIONS = [
  ['rsi_zone', 'rsiZone'], ['trend_bias', 'trendBias'], ['macd_flip', 'macdBias'],
  ['volume_band', 'volumeBand'], // VWAP is intraday-only; never a daily change dimension
];

function readWatchlist(name) {
  try { return JSON.parse(fs.readFileSync(path.join(PROFILES_DIR, name, 'watchlists.json'), 'utf8')).default || []; }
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
    if (symbols.some(s => snap?.symbols?.[s] && !snap.symbols[s].prevState)) {
      // Do not block a read on a network refresh of every watchlist.
      snapshotService.refresh().catch(err => logger.warn('[Today] refresh failed:', require('../utils/safe-error')(err)));
    }

    const needAttention = [];
    const unchanged = [];
    const pending = [];
    for (const symbol of symbols) {
      const entry = snap?.symbols?.[symbol];
      if (!entry || !entry.prevState) { pending.push(symbol); continue; }
      const events = diffEntry(entry);
      const material = events.filter(e => e.significance !== 'low');
      if (!material.length) { unchanged.push(symbol); continue; }
      needAttention.push({
        symbol, sector: entry.sector, price: entry.price, changePct: entry.changePct,
        events, summary: entry.summary, signals: (entry.signals || []).slice(0, 4),
        asOf: entry.candleDate, previousAsOf: entry.prevCandleDate, source: entry.source,
      });
    }
    needAttention.sort((a, b) => SIG_ORDER[a.events[0].significance] - SIG_ORDER[b.events[0].significance]);

    const [market, research] = await Promise.all([this._market(), this._research(symbols)]);
    return {
      profile,
      watchlistCount: symbols.length,
      needAttention, unchanged, pending,
      unchangedCount: unchanged.length,
      asOf: snap?.symbols ? this._latestDate(symbols, snap, 'candleDate') : null,
      previousAsOf: snap?.symbols ? this._latestDate(symbols, snap, 'prevCandleDate') : null,
      snapshot: snap ? { date: snap.date, generatedAt: snap.generatedAt } : null,
      freshness: this._freshness(symbols, snap),
      market, research,
    };
  }

  /**
   * Never show stale data as current. Stale = newest daily candle is 3+ weekdays old
   * (tolerates a weekend plus one exchange holiday), or the last refresh failed for some of the user's stocks.
   */
  _freshness(symbols, snap) {
    if (!symbols.length) return { stale: false };
    const asOf = snap?.symbols ? this._latestDate(symbols, snap, 'candleDate') : null;
    if (!asOf) return { stale: true, reason: 'No market data has been loaded yet.', asOf: null };
    const today = new Date(Date.now() + 5.5 * 3600e3);
    let weekdays = 0;
    for (let d = new Date(asOf + 'T00:00:00Z'); ; ) {
      d = new Date(d.getTime() + 86400e3);
      if (d.toISOString().slice(0, 10) > today.toISOString().slice(0, 10)) break;
      if (d.getUTCDay() % 6 !== 0) weekdays++;
    }
    const failed = (snap.failed || []).filter(s => symbols.includes(s));
    if (weekdays >= 3) return { stale: true, reason: `Data delayed. Last successful update: close of ${asOf}.`, asOf, generatedAt: snap.generatedAt, failed };
    if (failed.length) return { stale: true, reason: `Data delayed for ${failed.join(', ')} - showing the last known values.`, asOf, generatedAt: snap.generatedAt, failed };
    return { stale: false, asOf, generatedAt: snap.generatedAt };
  }

  _latestDate(symbols, snap, field) {
    const dates = symbols.map(s => snap.symbols[s]?.[field]).filter(Boolean).sort();
    return dates.length ? dates[dates.length - 1] : null;
  }

  async _market() {
    try {
      const b = await morningBriefService.assembleBrief();
      return {
        nifty: b.nifty, bankNifty: b.bankNifty, regime: b.regime, marketSentiment: b.marketSentiment,
        dataSource: b.dataSource, marketDataSource: b.marketDataSource, generatedAt: b.generatedAt,
      };
    } catch (err) { logger.warn(`[Today] market context failed: ${err.message}`); return null; }
  }

  async _research(watched) {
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
