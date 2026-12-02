/**
 * SnapshotService — one daily pull for the union of every profile's watchlist.
 *
 * Deliberately small: fetch daily candles (Yahoo v8, or deterministic mock in demo
 * mode) → compute categorical state + evidence → write data/snapshots/YYYY-MM-DD.json.
 * Everything per-user (watchlist membership, what to surface) is a filter over this
 * shared file. Last good entry per symbol is carried over when a fetch fails.
 */
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const { isDemoMode } = require('../config/kite.config');
const freeMarketData = require('./free-market-data.service');
const mockService = require('./mock.service');
const evidenceService = require('./evidence.service');
const { holdingsFile } = require('../utils/profile-paths');
const { computeMarketState } = require('../utils/market-state');

const PROFILES_DIR = path.join(__dirname, '../../profiles');
// Demo and live snapshots are kept apart so sample candles can never reach live users.
const snapDir = () => path.join(__dirname, '../../data/snapshots', isDemoMode() ? 'demo' : 'live');
const KEEP_FILES = 14;
const CONCURRENCY = 4;
const MIN_CANDLES = 30;

const istDate = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function writeAtomic(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(obj));
  fs.renameSync(tmp, file);
}

class SnapshotService {
  constructor() { this._running = null; }

  /** Union of all profiles' default-watchlist symbols. */
  getAllWatchlistSymbols() {
    const out = new Set();
    if (!fs.existsSync(PROFILES_DIR)) return [];
    for (const name of fs.readdirSync(PROFILES_DIR)) {
      try {
        const wl = JSON.parse(fs.readFileSync(path.join(PROFILES_DIR, name, 'watchlists.json'), 'utf8'));
        (wl.default || []).forEach(s => out.add(s));
      } catch (_) { /* profile without a watchlist */ }
      try {
        JSON.parse(fs.readFileSync(holdingsFile(name), 'utf8')).forEach(h => out.add(h.symbol));
      } catch (_) { /* profile without holdings */ }
    }
    return [...out];
  }

  /** Newest snapshot on disk, or null. */
  getLatest() {
    if (!fs.existsSync(snapDir())) return null;
    const files = fs.readdirSync(snapDir()).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    if (!files.length) return null;
    try { return JSON.parse(fs.readFileSync(path.join(snapDir(), files[files.length - 1]), 'utf8')); }
    catch (err) { logger.warn(`[Snapshot] unreadable ${files[files.length - 1]}: ${err.message}`); return null; }
  }

  async _fetchEntry(symbol) {
    let candles;
    let source;
    if (isDemoMode()) {
      candles = mockService.getHistoricalOHLCV(symbol, 180);
      source = 'demo';
    } else {
      let lastErr;
      for (let attempt = 0; attempt < 3; attempt++) {
        try { candles = await freeMarketData.getDailyCandles(symbol); break; }
        catch (err) { if (err.notFound) throw err; lastErr = err; await sleep(500 * 2 ** attempt); }
      }
      if (!candles) throw lastErr;
      source = 'Yahoo Finance (daily, ~15-min delayed)';
      // Yahoo returns today's still-forming candle during the session. Daily "state" must be built on
      // completed closes only, so drop it until ~16:00 IST (close 15:30 + feed delay).
      const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
      if (candles.length && candles[candles.length - 1].date === istDate() && ist.getUTCHours() < 16) candles.pop();
    }
    if (candles.length < MIN_CANDLES) throw new Error(`only ${candles.length} candles for ${symbol}`);

    const history = candles.map(c => ({ price: c.close, volume: c.volume }));
    const ohlc = candles.map(c => ({ open: c.open, high: c.high, low: c.low, close: c.close }));
    const ev = evidenceService._computeEvidence(symbol, symbol, history, ohlc, 'snapshot', { noVwap: true });
    const last = candles[candles.length - 1];
    const prev = candles[candles.length - 2];
    // State as of the previous close, so "what changed" works from a single pull.
    const prevEv = evidenceService._computeEvidence(symbol, symbol, history.slice(0, -1), ohlc.slice(0, -1), 'snapshot', { noVwap: true });
    return {
      symbol,
      price: ev.price,
      changePct: parseFloat(((last.close - prev.close) / prev.close * 100).toFixed(2)),
      candleDate: last.date,
      fetchedAt: new Date().toISOString(),
      source,
      state: computeMarketState(symbol, ev.technicals, ev.price),
      prevState: computeMarketState(symbol, prevEv.technicals, prevEv.price),
      prevCandleDate: prev.date,
      summary: ev.summary,
      signals: ev.signals,
      technicals: ev.technicals,
      keyLevels: ev.keyLevels,
      sector: ev.sector,
    };
  }

  /**
   * Refresh `symbols` (default: union of all watchlists). Failed symbols keep their
   * previous entry. Returns the written snapshot.
   */
  refresh(symbols) {
    if (this._running) return this._running;           // coalesce concurrent calls
    this._running = this._refresh(symbols).finally(() => { this._running = null; });
    return this._running;
  }

  async _refresh(symbols) {
    const targets = symbols || this.getAllWatchlistSymbols();
    const prev = this.getLatest();
    const entries = { ...(prev?.symbols || {}) };
    const failed = [];
    const notFound = [];

    const queue = [...targets];
    const worker = async () => {
      while (queue.length) {
        const sym = queue.shift();
        try { entries[sym] = await this._fetchEntry(sym); }
        catch (err) { (err.notFound ? notFound : failed).push(sym); logger.warn(`[Snapshot] ${sym}: ${err.message}`); }
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, worker));

    // Drop symbols nobody watches any more (only on a full refresh).
    if (!symbols) {
      const wanted = new Set(targets);
      Object.keys(entries).forEach(s => { if (!wanted.has(s)) delete entries[s]; });
    }

    const snap = { date: istDate(), generatedAt: new Date().toISOString(), failed, symbols: entries };
    Object.defineProperty(snap, 'notFound', { value: notFound, enumerable: false });
    writeAtomic(path.join(snapDir(), `${snap.date}.json`), snap);
    this._prune();
    logger.info(`[Snapshot] ${Object.keys(entries).length} symbols, ${failed.length} failed`);
    return snap;
  }

  _prune() {
    const files = fs.readdirSync(snapDir()).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    files.slice(0, Math.max(0, files.length - KEEP_FILES))
      .forEach(f => fs.unlinkSync(path.join(snapDir(), f)));
  }

  /**
   * Make sure `symbol` is in the latest snapshot. Throws {notFound:true} if the symbol
   * doesn't exist; any other fetch failure is swallowed (symbol shows as "pending").
   */
  async ensureSymbol(symbol) {
    if (this.getLatest()?.symbols?.[symbol]) return;
    const snap = await this.refresh([symbol]);
    if (snap.notFound?.includes(symbol)) { const e = new Error(`${symbol} not found`); e.notFound = true; throw e; }
  }
}

module.exports = new SnapshotService();
