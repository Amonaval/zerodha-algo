/**
 * Yahoo-from-this-host probe: run it ON the deployed host (Render shell) to validate market data at realistic scale.
 *   node scripts/yahoo-probe.js [count=100] [concurrency=4]
 * Reports success rate, HTTP errors, latency percentiles and candle completeness, using the same
 * FreeMarketDataService + concurrency the snapshot uses. Exit code 1 if success rate < 95%.
 */
const fmd = require('../backend/services/free-market-data.service');
const SYMBOLS = ('RELIANCE TCS HDFCBANK INFY ICICIBANK HINDUNILVR ITC SBIN BHARTIARTL KOTAKBANK LT AXISBANK ASIANPAINT MARUTI SUNPHARMA TITAN ULTRACEMCO BAJFINANCE NESTLEIND WIPRO HCLTECH ONGC NTPC POWERGRID TATAMOTORS TATASTEEL JSWSTEEL M&M ADANIENT ADANIPORTS COALINDIA TECHM INDUSINDBK BAJAJFINSV DRREDDY CIPLA EICHERMOT GRASIM HEROMOTOCO HINDALCO BRITANNIA APOLLOHOSP DIVISLAB SBILIFE HDFCLIFE BPCL TATACONSUM UPL SHREECEM '
  + 'DIXON CDSL PIDILITIND DMART HAVELLS SIEMENS ABB BEL HAL IRCTC ZOMATO TRENT VEDL PFC RECLTD BANKBARODA PNB CANBK IDFCFIRSTB FEDERALBNK AUBANK BANDHANBNK MUTHOOTFIN CHOLAFIN LICHSGFIN GODREJCP DABUR MARICO COLPAL BERGEPAINT AMBUJACEM ACC DALBHARAT LUPIN AUROPHARMA TORNTPHARM ALKEM MPHASIS PERSISTENT COFORGE LTIM NAUKRI POLYCAB VOLTAS CROMPTON ASHOKLEY TVSMOTOR BALKRISIND MRF BOSCHLTD').split(' ');
const count = Math.min(parseInt(process.argv[2] || '100', 10), SYMBOLS.length);
const conc = parseInt(process.argv[3] || '4', 10);

(async () => {
  const queue = SYMBOLS.slice(0, count), results = [];
  const worker = async () => {
    while (queue.length) {
      const sym = queue.shift(), t0 = Date.now();
      try { const c = await fmd.getDailyCandles(sym); results.push({ sym, ok: c.length >= 30, ms: Date.now() - t0, candles: c.length, last: c[c.length - 1]?.date }); }
      catch (e) { results.push({ sym, ok: false, ms: Date.now() - t0, err: e.notFound ? 'NOT_FOUND' : (e.response?.status ? `HTTP ${e.response.status}` : e.code || e.message) }); }
    }
  };
  const t = Date.now();
  await Promise.all(Array.from({ length: conc }, worker));
  const ok = results.filter(r => r.ok), lat = results.map(r => r.ms).sort((a, b) => a - b);
  const errs = {}; results.filter(r => !r.ok).forEach(r => { const k = r.err || `only ${r.candles} candles`; (errs[k] = errs[k] || []).push(r.sym); });
  const dates = {}; ok.forEach(r => { dates[r.last] = (dates[r.last] || 0) + 1; });
  const rate = ok.length / results.length;
  console.log(JSON.stringify({ symbols: results.length, concurrency: conc, success: ok.length, successRate: +(rate * 100).toFixed(1) + '%', totalSeconds: +((Date.now() - t) / 1000).toFixed(1),
    latencyMs: { p50: lat[Math.floor(lat.length * .5)], p95: lat[Math.floor(lat.length * .95)], max: lat[lat.length - 1] }, errors: errs, lastCandleDateCounts: dates }, null, 2));
  process.exit(rate >= 0.95 ? 0 : 1);
})();
