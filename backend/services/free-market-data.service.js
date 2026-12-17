/**
 * FreeMarketDataService
 *
 * Fetches live Indian market data from Yahoo Finance v8 chart API.
 * No API key, no authentication, no cookies required.
 *
 * Data is 15-minute delayed during market hours (standard for free feeds).
 * Actual provider attempts are persisted per instrument in two IST windows.
 *
 * Confirmed working symbols (^NSEI, ^NSEBANK, ^INDIAVIX, sector indices).
 * Yahoo Finance v7 quote API returns 401 — use v8/finance/chart only.
 */

const axios = require('axios');
const {auditedRequest}=require('../utils/provider-audit');
function checkAccess(purpose,symbol){
  if(!dailyAllowed(purpose,symbol))throw Object.assign(Error('Daily research disabled'),{deferred:true});
}
const logger = require('../utils/logger');

const BASE_URL = 'https://query2.finance.yahoo.com/v8/finance/chart';
const {DailyCache,dailyCache} = require('./daily-cache');
const {DailyAcquisition,dailyAllowed}=require('./daily-acquisition');
const path=require('node:path');
const {expectedClose} = require('../utils/today-coverage');
const {captureDataMode, assertDataMode} = require('../utils/data-mode');

const SYMBOL_MAP = [
  { key: 'nifty',    symbol: '^NSEI',      label: 'NIFTY 50' },
  { key: 'bankNifty',symbol: '^NSEBANK',   label: 'BANK NIFTY' },
  { key: 'vix',      symbol: '^INDIAVIX',  label: 'India VIX' },
  // Sector indices
  { key: 'IT',       symbol: '^CNXIT',     label: 'IT',     isSector: true },
  { key: 'Pharma',   symbol: '^CNXPHARMA', label: 'Pharma', isSector: true },
  { key: 'Auto',     symbol: '^CNXAUTO',   label: 'Auto',   isSector: true },
  { key: 'FMCG',     symbol: '^CNXFMCG',   label: 'FMCG',   isSector: true },
  { key: 'Metals',   symbol: '^CNXMETAL',  label: 'Metals', isSector: true },
  { key: 'Realty',   symbol: '^CNXREALTY', label: 'Realty', isSector: true },
  { key: 'Energy',   symbol: '^CNXENERGY', label: 'Energy', isSector: true },
];

class FreeMarketDataService {
  constructor() {
    this.indices = new DailyCache({limit:SYMBOL_MAP.length,budget:20});
    const dir=path.join(__dirname,'../../data/daily-acquisitions');
    this.stockAcquisition=new DailyAcquisition({directory:path.join(dir,'stocks')});
    this.indexAcquisition=new DailyAcquisition({directory:path.join(dir,'indices'),limit:SYMBOL_MAP.length});
  }

  async _fetchOne(symbol,purpose) {
    checkAccess(purpose);
    const url = BASE_URL+'/'+encodeURIComponent(symbol)+'?interval=1d&range=1d';
    const res = await auditedRequest('yahoo',symbol,()=>axios.get(url,{timeout:8000,headers:{'User-Agent':'Mozilla/5.0'}}));
    const meta = res.data?.chart?.result?.[0]?.meta;
    const price = meta?.regularMarketPrice;
    const prevClose = meta?.chartPreviousClose ?? meta?.previousClose;
    const time = meta?.regularMarketTime;
    if(![price,prevClose,time].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid index observation');
    return {price,prevClose,change:price-prevClose,changePct:(price-prevClose)/prevClose*100,
      session:new Date(time*1000+19800000).toISOString().slice(0,10),asOf:new Date(time*1000).toISOString()};
  }

  async getMarketData(purpose) {
    checkAccess(purpose);
    const mode=captureDataMode();
    if(!this._inflight)this._inflight=this._getMarketData(purpose).then(data=>{
      assertDataMode(mode);
      return data;
    }).finally(()=>{this._inflight=null;});
    return this._inflight;
  }

  async _getMarketData(purpose) {
    const mode=captureDataMode();
    const session=expectedClose();
    const queue=SYMBOL_MAP.slice();
    const raw={},lastGood={};
    const worker=async()=>{
      while(queue.length){
        checkAccess(purpose);
        assertDataMode(mode);
        const {symbol,key}=queue.shift();
        try{
          const {value:row}=await this.indexAcquisition.read(key.toUpperCase(),
            ()=>this.indices.fetch(key,()=>this._fetchOne(symbol,purpose)));
          if(row.session<session)lastGood[key]=row;
          else raw[key]=row;
        }catch(error){
          if(error.stale)lastGood[key]=error.lastGood.value;
        }
      }
    };
    await Promise.all(Array.from({length:4},worker));

    // Build sector list sorted by change %
    const sectors = SYMBOL_MAP
      .filter(s => s.isSector && raw[s.key])
      .map(s => ({ sector: s.label, changePct: raw[s.key].changePct }))
      .sort((a, b) => b.changePct - a.changePct);

    // Also add Banking from bankNifty data
    if (raw.bankNifty) {
      const bankEntry = { sector: 'Banking', changePct: raw.bankNifty.changePct };
      // Insert in sorted position
      const idx = sectors.findIndex(s => s.changePct < bankEntry.changePct);
      if (idx === -1) sectors.push(bankEntry);
      else sectors.splice(idx, 0, bankEntry);
    }

    const data = {
      fetchedAt:Object.values(raw).map(row=>row.asOf).sort().at(-1)??null,
      expectedSession:session, coverage:{covered:Object.keys(raw).length,total:SYMBOL_MAP.length},
      stale:!Object.keys(raw).length, lastGood,
      source: 'Yahoo Finance (15-min delayed)',
      nifty: raw.nifty,
      bankNifty: raw.bankNifty,
      vix: raw.vix,
      sectors,
      observations:raw,
    };

    logger.info(`FreeMarketData: fetched — NIFTY ${raw.nifty?.changePct?.toFixed(2)}% | VIX ${raw.vix?.price?.toFixed(2)}`);
    return data;
  }

  /**
   * Daily candles for one NSE equity (~6 months). Used by SnapshotService.
   * Throws an error with `.notFound = true` when Yahoo says the symbol doesn't exist.
   * Returns [{ date, open, high, low, close, volume }] oldest → newest.
   */
  async getDailyCandlesObservation(symbol,purpose) {
    checkAccess(purpose,symbol);
    return this.stockAcquisition.read(symbol,()=>dailyCache.fetch(symbol,()=>this._loadCandles(symbol,purpose)));
  }

  async getDailyCandles(symbol) {
    return (await this.getDailyCandlesObservation(symbol)).value;
  }

  async _loadCandles(nseSymbol,purpose) {
    checkAccess(purpose,nseSymbol);
    const path = `${encodeURIComponent(nseSymbol + '.NS')}?interval=1d&range=6mo`;
    let res;
    try {
      res = await auditedRequest('yahoo',nseSymbol,()=>axios.get(`${BASE_URL}/${path}`, { timeout: 8000, headers: { 'User-Agent': 'Mozilla/5.0' } }));
    } catch (err) {
      if (err.response?.status === 404) {
        const e = new Error(`${nseSymbol} not found`); e.notFound = true; throw e;
      }
      throw err;
    }
    const r = res.data?.chart?.result?.[0];
    const q = r?.indicators?.quote?.[0];
    if (r?.meta?.symbol!==nseSymbol+'.NS'||r.meta.currency!=='INR'||!Array.isArray(r.timestamp)||!q) throw new Error(`no candles for ${nseSymbol}`);
    const out = [];
    r.timestamp.forEach((t, i) => {
      if (!Number.isSafeInteger(t)||t<=0||t*1000>Date.now()||
          ![q.open?.[i],q.high?.[i],q.low?.[i],q.close?.[i]].every(v=>Number.isFinite(v)&&v>0) ||
          q.high[i]<Math.max(q.open[i],q.close[i])||q.low[i]>Math.min(q.open[i],q.close[i])||
          !Number.isSafeInteger(q.volume?.[i]) || q.volume[i]<0 || (i && t<=r.timestamp[i-1])) throw Error('Invalid candle');
      const date=new Date(t*1000+19800000).toISOString().slice(0,10);
      if(date===out.at(-1)?.date||Number(q.close[i].toFixed(4))<=0)throw Error('Invalid daily close');
      out.push({
        date,
        open: q.open[i], high: q.high[i], low: q.low[i], close: Number(q.close[i].toFixed(4)), volume: q.volume[i],
      });
    });
    return out;
  }

  invalidateCache() {
    this.indices.entries.clear();
  }
}

module.exports = new FreeMarketDataService();
