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
const {dailyUniverse}=require('../config/sector-mapping');
const { holdingsFile,watchlistFile } = require('../utils/profile-paths');
const { computeMarketState } = require('../utils/market-state');
const { datedReturns } = require('../utils/portfolio-returns');

const PROFILES_DIR = path.join(__dirname, '../../profiles');
// Demo and live snapshots are kept apart so sample candles can never reach live users.
const snapDir = (demo = isDemoMode()) => path.join(__dirname, '../../data/snapshots', demo ? 'demo' : 'live');
const { SerialQueue } = require('../utils/serial-queue');
const KEEP_FILES = 14;
const CONCURRENCY = 4;
const MIN_CANDLES = 30;

const istDate = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const {captureDataMode,assertDataMode}=require('../utils/data-mode');
const {dailyCache}=require('./daily-cache');
const {dailyWindow,localPersonalEnabled,dailyAllowed}=require('./daily-acquisition');
const {expectedClose,cutoff}=require('../utils/today-coverage');

function writeAtomic(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(obj));
  fs.renameSync(tmp, file);
}

class SnapshotService {
  constructor() { this._running = new Map(); this._queue = new SerialQueue(); }

  /** Union of all profiles' default-watchlist symbols. */
  getAllWatchlistSymbols() {
    const out = new Set();
    if (!fs.existsSync(PROFILES_DIR)) return [];
    for (const name of fs.readdirSync(PROFILES_DIR)) {
      try {
        const wl = JSON.parse(fs.readFileSync(watchlistFile(name), 'utf8'));
        (wl.default || []).forEach(s => out.add(s));
      } catch (_) { /* profile without a watchlist */ }
      try {
        JSON.parse(fs.readFileSync(holdingsFile(name), 'utf8')).forEach(h => out.add(h.symbol));
      } catch (_) { /* profile without holdings */ }
    }
    return [...out];
  }

  /** Newest snapshot on disk, or null. */
  getLatest(demo = isDemoMode()) {
    const dir = snapDir(demo);
    if (!fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    if (!files.length) return null;
    try { return JSON.parse(fs.readFileSync(path.join(dir, files[files.length - 1]), 'utf8')); }
    catch (err) { logger.warn(`[Snapshot] unreadable ${files[files.length - 1]}: ${err.message}`); return null; }
  }

  getPublished(personal=false) {
    try { return JSON.parse(fs.readFileSync(path.join(snapDir(false),personal?'personal.json':'published.json'),'utf8')); }
    catch { return null; }
  }

  _fetchEntry(symbol, demo, purpose) {
    if(!demo&&!dailyAllowed(purpose,symbol))return Promise.reject(Error('Daily research disabled'));
    return dailyCache.read({symbol,session:demo?istDate():expectedClose(),demo,dataset:'evidence',window:demo?'':dailyWindow().key},
      ()=>this._deriveEntry(symbol,demo,purpose));
  }

  async _deriveEntry(symbol, demo,purpose) {
    let candles;
    let source,observedAt,failed=false;
    if (demo) {
      candles = mockService.getHistoricalOHLCV(symbol, 180);
      source = 'demo';
    } else {
      let observation;
      try{observation=await freeMarketData.getDailyCandlesObservation(symbol,purpose);}
      catch(error){if(!error.stale||error.notFound)throw error;observation=error.lastGood;failed=true;}
      candles=observation.value;
      observedAt=observation.observedAt;
      source = 'Yahoo Finance (daily, ~15-min delayed)';
      // Never promote a morning-cached unfinished candle to a completed close
      // just because the UI reads it later. Use the original acquisition time.
      const completed=expectedClose(Date.parse(observation.requestedAt||observedAt));
      candles=candles.filter(row=>row.date<=completed&&cutoff(row.date));
    }
    if (!candles.length) throw new Error('No completed candles');
    const last = candles.at(-1);
    const prev = candles.at(-2);
    const mark = {
      symbol, source, price:last.close, volume:last.volume, candleDate:last.date,
      previousClose:prev?.close, prevCandleDate:prev?.date,
      fetchedAt:observedAt||new Date().toISOString(),
      ...(failed?{failed:true}:{}),
      priceHistory:candles.slice(-61).map(({date,close})=>({date,close})),
    };
    if (candles.length < MIN_CANDLES) return {
      ...mark, signals:[], summary:`Only ${candles.length} completed daily observations. Technical indicators need at least ${MIN_CANDLES}.`
    };

    const history = candles.map(c => ({ price: c.close, volume: c.volume }));
    const ohlc = candles.map(c => ({ open: c.open, high: c.high, low: c.low, close: c.close }));
    const ev = evidenceService._computeEvidence(symbol, symbol, history, ohlc, 'snapshot', { noVwap: true });
    // State as of the previous close, so "what changed" works from a single pull.
    const prevEv = evidenceService._computeEvidence(symbol, symbol, history.slice(0, -1), ohlc.slice(0, -1), 'snapshot', { noVwap: true });
    return {
      ...mark,
      ...(demo?{ranking:require('./opportunity.service')._scoreSymbol(symbol,history,16.4,0.6)}:{}),
      averageVolume20: Math.round(candles.slice(-21,-1).reduce((sum,row)=>sum+row.volume,0)/20),
      changePct: demo ? parseFloat(((last.close - prev.close) / prev.close * 100).toFixed(2)) : null,
      state: computeMarketState(symbol, ev.technicals, ev.price),
      prevState: computeMarketState(symbol, prevEv.technicals, prevEv.price),
      summary: ev.summary,
      signals: ev.signals,
      technicals: ev.technicals,
      keyLevels: ev.keyLevels,
      sector: ev.sector,
      // Raw live history is not independently verified for corporate actions.
      ...(demo?{returnHistory:datedReturns(candles)}:{}),
    };
  }

  /**
   * Refresh approved symbols or run the scheduled projection. Failed symbols keep their
   * previous entry. Returns the written snapshot.
   */
  refresh(symbols) {
    const mode=captureDataMode();
    const demo=mode.demo;
    const targets = symbols ? [...new Set(symbols)].filter(s=>demo||dailyAllowed('shared',s)).sort() : null;
    if(targets?.length===0||(!targets&&!demo&&!dailyAllowed('scheduled')))return Promise.resolve(null);
    const key = JSON.stringify([demo,mode.generation,targets]);
    if (this._running.has(key)) return this._running.get(key);
    if(this._running.size>=32||targets?.length>500)return Promise.reject(Error('Snapshot capacity reached'));
    const p = this._queue.run(demo ? 'demo' : 'live', async () => {
      // Capture the data mode for the whole operation; never write into the other mode's directory.
      assertDataMode(mode);
      return this._refresh(targets, demo, mode);
    }).finally(() => this._running.delete(key));
    this._running.set(key, p);
    return p;
  }

  // Sleep outside the write queue. Only scheduled, budget-approved jobs
  // may continue, and only for public keys denied a slot in the last window.
  async refreshScheduled(wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))) {
    const mode=captureDataMode(),session=expectedClose();
    let snap=await this.refresh();
    for(let round=0;round<Math.ceil(dailyUniverse.length/dailyCache.budget);round++){
      if(mode.demo||!snap?.deferred?.length||process.env.SHARED_DAILY_BUDGET_ACK!=='true'||
         process.env.SHARED_DAILY_APPROVED_ACK!=='true'&&!localPersonalEnabled())break;
      await wait(61000);
      snap=await this._queue.run('live',()=>{
        assertDataMode(mode);
        if(!dailyAllowed('scheduled')||expectedClose()!==session||process.env.SHARED_DAILY_BUDGET_ACK!=='true'||
           process.env.SHARED_DAILY_APPROVED_ACK!=='true'&&!localPersonalEnabled())return snap;
        return this._refresh(null,false,mode,new Set(snap.deferred));
      });
      if(!snap||expectedClose()!==session)break;
    }
    return snap;
  }

  async _refresh(symbols, demo, mode=captureDataMode(),resume=null) {
    const publishShared=!symbols&&!demo&&process.env.SHARED_DAILY_APPROVED_ACK==='true';
    const publishPersonal=!symbols&&!demo&&localPersonalEnabled();
    const publish=publishShared||publishPersonal;
    const targets=[...new Set(symbols || [...(publish?dailyUniverse:[]), ...(demo?this.getAllWatchlistSymbols():[]),
      ...(publishPersonal?freeMarketData.stockAcquisition.symbols():[])])]
      .filter(s=>typeof s==='string'&&/^[A-Z0-9&-]{1,20}$/.test(s)).slice(0,500);
    const prev=this.getLatest(demo);
    const entries={...(prev?.symbols || {})};
    const failed=new Set(prev?.failed || []);
    const invalid=new Set(prev?.invalid || []);
    const wanted=new Set([...targets,...(symbols?Object.keys(entries):[])].slice(0,500));
    for(const key of Object.keys(entries))if(!wanted.has(key))delete entries[key];
    for(const set of [failed,invalid])for(const key of set)if(!wanted.has(key))set.delete(key);
    // A partial refresh resumes with the oldest outstanding symbols.
    const deferred=new Set();
    const queue=dailyCache.refreshOrder(resume?dailyUniverse.filter(s=>resume.has(s)):targets,demo);
    const worker = async () => {
      while (queue.length) {
        assertDataMode(mode);
        const sym = queue.shift();
        try {
          entries[sym] = await this._fetchEntry(sym, demo, symbols?'shared':'scheduled');
          if(entries[sym].failed)failed.add(sym);else failed.delete(sym);
          invalid.delete(sym);
        } catch (err) {
          if(err.deferred){
            if(publish&&dailyUniverse.includes(sym))deferred.add(sym);
            continue;
          }
          if (err.notFound) { invalid.add(sym); failed.delete(sym); }
          else { failed.add(sym); invalid.delete(sym); }
          logger.warn(`[Snapshot] ${err.notFound ? 'not found' : 'provider or data unavailable'}`);
        }
      }
    };
    await Promise.all(Array.from({length: Math.min(CONCURRENCY,targets.length)},worker));
    assertDataMode(mode);
    if(!demo&&!dailyAllowed(symbols?'shared':'scheduled',targets[0]))return null;
    const snap = {deferred:[...deferred],date:istDate(),generatedAt:new Date().toISOString(),failed:[...failed],invalid:[...invalid],symbols:entries};
    const dir=snapDir(demo);
    writeAtomic(path.join(dir,`${snap.date}.json`),snap);
    for(const personal of [...(publishShared?[false]:[]),...(publishPersonal?[true]:[])]){
      // Only scheduled fixed-universe refreshes change either projection. An individual
      // addition to a private list cannot change its membership or timestamps.
      const previous=this.getPublished(personal);
      const symbols={},publicFailures=[];
      for(const key of dailyUniverse){
        const keep=deferred.has(key)||(resume&&!resume.has(key));
        const row=keep||failed.has(key)?previous?.symbols?.[key]:entries[key];
        if(keep?previous?.failed?.includes(key):failed.has(key))publicFailures.push(key);
        if(row&&(keep||!invalid.has(key)))symbols[key]=row;
      }
      writeAtomic(path.join(dir,personal?'personal.json':'published.json'),{symbols,failed:publicFailures});
    }
    this._prune(dir);
    logger.info(`[Snapshot] ${Object.keys(entries).length} symbols, ${failed.size} failed, ${invalid.size} invalid`);
    return snap;
  }

  _prune(dir) {
    const files=fs.readdirSync(dir).filter(f=>/^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    files.slice(0,Math.max(0,files.length-KEEP_FILES)).forEach(f=>fs.unlinkSync(path.join(dir,f)));
  }

  /**
   * Make sure `symbol` is in the latest snapshot. Throws {notFound:true} if the symbol
   * doesn't exist; any other fetch failure is swallowed (symbol shows as "pending").
   */
  async ensureSymbol(symbol) {
    const demo = isDemoMode();
    const current = this.getLatest(demo);
    if (current?.symbols?.[symbol]?.candleDate === expectedClose() && !current.invalid?.includes(symbol) && !current.failed?.includes(symbol)) return;
    const snap = await this.refresh([symbol]);
    if (demo !== isDemoMode()) throw new Error('Snapshot mode changed');
    if (snap?.invalid?.includes(symbol)) { const e = new Error(`${symbol} not found`); e.notFound = true; throw e; }
  }
}

module.exports = new SnapshotService();
