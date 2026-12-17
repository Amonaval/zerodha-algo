const logger = require('../utils/logger');
const { isDemoMode } = require('../config/kite.config');
const freeMarketData = require('./free-market-data.service');

// VIX condition bands — mirrors vix.service.js logic
function vixCondition(vix) {
  if (vix < 12)  return { condition: 'VERY_LOW',  recommendation: 'Volatility is extremely low; historically such calm has sometimes been followed by sharp moves.' };
  if (vix < 15)  return { condition: 'LOW',       recommendation: 'Volatility is low; the market is calm.' };
  if (vix < 20)  return { condition: 'NORMAL',    recommendation: 'Volatility is in its normal range.' };
  if (vix < 25)  return { condition: 'ELEVATED',  recommendation: 'Volatility is elevated; price swings are likely to be larger than usual.' };
  if (vix < 35)  return { condition: 'HIGH',      recommendation: 'Volatility is high; price swings are likely to be large.' };
  return          { condition: 'EXTREME',          recommendation: 'Volatility is extreme; the market is under stress.' };
}

class MorningBriefService {
  constructor() {
    this.vixService = null;
    this.heatmapService = null;
    this.scannerService = null;
  }

  setVixService(s)     { this.vixService = s; }
  setHeatmapService(s) { this.heatmapService = s; }
  setScannerService(s) { this.scannerService = s; }

  /**
   * Assemble the full morning brief.
   *
   * Demo must never acquire live observations.
   */
  async assembleBrief({ includeScans = true, marketData = null } = {}) {
    if (isDemoMode()) return require('./mock.service').getMorningBrief();
    try {
      // ── 1. Real market data from Yahoo Finance (free, no auth) ──────────
      const market = marketData || await freeMarketData.getMarketData();

      // ── 2. Market regime from Yahoo VIX ─────────────────────────────────
      const vixPrice = market.vix?.price ?? (isDemoMode() ? this.vixService?.getCurrentVIX() : null);
      const { condition, recommendation } = Number.isFinite(vixPrice) ? vixCondition(vixPrice) : { condition: 'UNKNOWN', recommendation: 'Volatility data unavailable.' };

      // VIX trend from Kite VIX service history if available
      let trend = 'STABLE';
      try {
        if (includeScans && this.vixService?.getVIXStats) {
          const stats = this.vixService.getVIXStats();
          if (stats?.readingsCount >= 6) {
            const diff = stats.current - stats.average;
            if (diff > 1.5)  trend = 'RISING';
            else if (diff < -1.5) trend = 'FALLING';
          }
        }
      } catch (_) {}

      const regime = {
        vix: Number.isFinite(vixPrice) ? parseFloat(vixPrice.toFixed(2)) : null,
        condition,
        recommendation,
        trend,
      };

      // ── 3. Sector context from Yahoo Finance sector indices ──────────────
      const sectors = market.sectors;
      const advancing = sectors.filter(s => s.changePct > 0).length;
      const declining  = sectors.filter(s => s.changePct < 0).length;
      const total      = sectors.length;

      const sectorLeaders = sectors.slice(0, 3).filter(s => s.changePct > 0);
      const sectorLaggers = [...sectors].reverse().slice(0, 2).filter(s => s.changePct < 0);

      let marketSentiment = total ? 'MIXED' : 'UNKNOWN';
      const pctAdv = advancing / (total || 1);
      if (total && pctAdv >= 0.65)      marketSentiment = 'BULLISH';
      else if (total && pctAdv <= 0.35) marketSentiment = 'BEARISH';

      const breadth = { advancing, declining, total };

      // ── 4. Opportunities from scanner ───────────────────────────────────
      const { topOpportunities, scanSummary, noSetup } = !includeScans ? { topOpportunities: [], scanSummary: [], noSetup: null } : isDemoMode()
        ? await this._demoOpportunities()
        : await this._buildOpportunities();

      // ── 5. Assemble ───────────────────────────────────────────────────────
      return {
        generatedAt: new Date().toISOString(),
        date: new Date().toLocaleDateString('en-IN', {
          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        }),
        dataSource: 'live',
        marketDataSource: market.source,
        nifty:     market.nifty,
        bankNifty: market.bankNifty,
        regime,
        marketSentiment,
        breadth,
        sectorLeaders,
        sectorLaggers,
        topOpportunities,
        scanSummary,
        noSetup,
      };

    } catch (err) {
      // Sample data is for demo mode only — in live mode surface the failure instead of faking a brief.
      if (!isDemoMode()) throw err;
      logger.warn('Morning brief: using demo mock:', err.message);
      return require('./mock.service').getMorningBrief();
    }
  }

  dailyBrief(base,stocks,scans,groups) {
    const sectors=Object.values(groups).map(({name,change})=>({sector:name,changePct:change}))
      .sort((a,b)=>b.changePct-a.changePct);
    const positive=sectors.filter(row=>row.changePct>0);
    const negative=sectors.filter(row=>row.changePct<0).reverse();
    const breadth={advancing:positive.length,declining:negative.length,total:sectors.length};
    const topOpportunities=stocks.flatMap(({symbol,evidence,volume,averageVolume20})=>{
      const templates=scans.filter(scan=>scan.matches.includes(symbol)).map(scan=>scan.name);
      return templates.length?[{symbol,templates,rsi:evidence.technicals?.rsi,
        volumeVsAvg:averageVolume20>0?volume/averageVolume20:null}]:[];
    }).sort((a,b)=>b.templates.length-a.templates.length||a.symbol.localeCompare(b.symbol)).slice(0,5);
    return {...base,breadth,sectorLeaders:positive.slice(0,3),sectorLaggers:negative.slice(0,2),
      marketSentiment:!sectors.length?'UNKNOWN':positive.length/sectors.length>=0.65?'BULLISH':
        negative.length/sectors.length>=0.65?'BEARISH':'MIXED',
      topOpportunities,noSetup:!topOpportunities.length,
      scanSummary:scans.map(({name,id,matches})=>({templateId:id,templateName:name,count:matches.length,topSymbols:matches.slice(0,3)}))};
  }

  // Scanner opportunities — used in live Kite mode
  async _buildOpportunities() {
    // No scanner, or live mode without a broker (validation environment): no scan results to show
    if (process.env.ENABLE_BRIEF_SCAN !== 'true' || !this.scannerService || !require('../config/kite.config').getKiteInstance()) return { topOpportunities: [], scanSummary: [], noSetup: true };

    const templates = this.scannerService.getTemplates?.() ?? [];
    const symbolMap = new Map();
    const scanSummary = [];

    for (const template of templates) {
      try {
        const results = await this.scannerService.runScan(template.id);
        scanSummary.push({
          templateId: template.id,
          templateName: template.name,
          count: results.length,
          topSymbols: results.slice(0, 3).map(r => r.symbol),
        });
        for (const r of results) {
          if (!symbolMap.has(r.symbol)) {
            symbolMap.set(r.symbol, { symbol: r.symbol, templates: [], rsi: r.rsi, volumeVsAvg: r.volumeVsAvg, radarScore: r.radarScore ?? null });
          }
          symbolMap.get(r.symbol).templates.push(template.name);
        }
      } catch (e) {
        logger.error(`Morning brief scan error (${template.id}):`, e.message);
      }
    }

    const topOpportunities = Array.from(symbolMap.values())
      .sort((a, b) => b.templates.length - a.templates.length)
      .slice(0, 5);

    return { topOpportunities, scanSummary, noSetup: topOpportunities.length === 0 };
  }

  // Demo scanner opportunities from mock service
  async _demoOpportunities() {
    try {
      const mock = require('./mock.service');
      const brief = mock.getMorningBrief();
      return {
        topOpportunities: brief.topOpportunities,
        scanSummary: brief.scanSummary,
        noSetup: brief.noSetup,
      };
    } catch (_) {
      return { topOpportunities: [], scanSummary: [], noSetup: true };
    }
  }
}

module.exports = new MorningBriefService();
