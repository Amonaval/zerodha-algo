const path = require('path');
const fs   = require('fs');
const logger = require('../utils/logger');
const { VIX_BANDS } = require('../utils/vix-band');

const SAMPLE_LABEL = (n) => {
  if (n >= 100) return 'Strong personal dataset';
  if (n >= 50)  return 'Meaningful personal evidence';
  if (n >= 20)  return 'Useful directional evidence';
  if (n >= 10)  return 'Early evidence';
  if (n >= 1)   return 'Very low sample — directional only';
  return 'No data yet';
};

function computeMetrics(trades) {
  const completed = trades.filter(t => t.status === 'COMPLETE' && t.pnl != null);
  const count = completed.length;
  if (count === 0) {
    return { count: 0, winRate: null, avgPnl: null, totalPnl: null, profitFactor: null, avgRR: null, sampleLabel: SAMPLE_LABEL(0) };
  }

  const winners = completed.filter(t => t.pnl > 0);
  const losers  = completed.filter(t => t.pnl <= 0);
  const winRate = Math.round((winners.length / count) * 100);
  const totalPnl = completed.reduce((s, t) => s + t.pnl, 0);
  const avgPnl = totalPnl / count;

  const sumWin  = winners.reduce((s, t) => s + t.pnl, 0);
  const sumLoss = Math.abs(losers.reduce((s, t) => s + t.pnl, 0));
  const profitFactor = sumLoss > 0 ? parseFloat((sumWin / sumLoss).toFixed(2)) : null;

  const rrTrades = completed.filter(t => t.stopLoss && t.target && t.entryPrice);
  const avgRR = rrTrades.length > 0
    ? parseFloat((rrTrades.reduce((s, t) => {
        const reward = t.target - t.entryPrice;
        const risk   = t.entryPrice - t.stopLoss;
        return risk > 0 ? s + reward / risk : s;
      }, 0) / rrTrades.length).toFixed(2))
    : null;

  return {
    count,
    winRate,
    avgPnl: parseFloat(avgPnl.toFixed(2)),
    totalPnl: parseFloat(totalPnl.toFixed(2)),
    profitFactor,
    avgRR,
    sampleLabel: SAMPLE_LABEL(count),
  };
}

function pearson(xs, ys) {
  const n = xs.length;
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx  += (xs[i] - mx) ** 2;
    dy  += (ys[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null;
  return parseFloat((num / Math.sqrt(dx * dy)).toFixed(2));
}

function correlationLabel(r, n) {
  if (r == null) return 'Not enough data';
  const a = Math.abs(r);
  const strength = a >= 0.6 ? 'Strong' : a >= 0.3 ? 'Moderate' : 'Weak';
  const dir = r >= 0 ? 'positive' : 'negative';
  return `${strength} ${dir} (n=${n})`;
}

function pnlPct(t) {
  if (t.pnlPercentage != null) return t.pnlPercentage;
  if (t.entryPrice && t.exitPrice) return parseFloat((((t.exitPrice - t.entryPrice) / t.entryPrice) * 100).toFixed(2));
  return null;
}

const HOLD_BUCKETS = [
  { bucket: 'intraday', label: 'Intraday (<1 day)', maxDays: 1 },
  { bucket: '1-3d',     label: '1–3 days',          maxDays: 3 },
  { bucket: '3-7d',     label: '3–7 days',          maxDays: 7 },
  { bucket: '7d+',      label: '7+ days',           maxDays: Infinity },
];

function holdingDays(t) {
  const start = t.timestamp || t.createdAt;
  if (!start || !t.exitTimestamp) return null;
  const ms = new Date(t.exitTimestamp) - new Date(start);
  return isNaN(ms) || ms < 0 ? null : ms / 86400000;
}

function computeOutcomeAnalysis(trades) {
  const intel = trades.filter(t => t.intelligence?.sourceFlow === 'opportunity');
  const completed = intel.filter(t => t.status === 'COMPLETE' && t.pnl != null);

  // Score -> outcome scatter
  const scatter = completed
    .filter(t => t.intelligence.opportunityScore != null)
    .map(t => ({
      symbol: t.tradingSymbol,
      score: t.intelligence.opportunityScore,
      pnl: t.pnl,
      pnlPct: pnlPct(t),
      strategy: t.strategyName || null,
    }));
  const withPct = scatter.filter(p => p.pnlPct != null);
  const r = pearson(withPct.map(p => p.score), withPct.map(p => p.pnlPct));

  // Regime performance
  const tagged = completed.filter(t => t.intelligence.vixAtEntry != null && t.intelligence.marketRegime);
  const regimes = VIX_BANDS.map(band => ({
    regime: band,
    ...computeMetrics(tagged.filter(t => t.intelligence.marketRegime === band)),
  }));

  // Strategy x regime
  const combos = new Map();
  tagged.forEach(t => {
    const key = `${t.strategyName || 'Unknown'}||${t.intelligence.marketRegime}`;
    if (!combos.has(key)) combos.set(key, []);
    combos.get(key).push(t);
  });
  const strategyRegime = [...combos.entries()]
    .map(([key, list]) => {
      const [strategy, regime] = key.split('||');
      return { strategy, regime, ...computeMetrics(list) };
    })
    .sort((a, b) => b.avgPnl - a.avgPnl);
  const ranked = strategyRegime.filter(c => c.count >= 2);
  const bestCombo  = ranked.length ? ranked[0] : null;
  const worstCombo = ranked.length > 1 ? ranked[ranked.length - 1] : null;

  // Holding period
  const timed = completed.map(t => ({ t, days: holdingDays(t) })).filter(x => x.days != null);
  const buckets = HOLD_BUCKETS.map((b, i) => {
    const min = i === 0 ? -Infinity : HOLD_BUCKETS[i - 1].maxDays;
    const list = timed.filter(x => x.days >= min && x.days < b.maxDays).map(x => x.t);
    return { bucket: b.bucket, label: b.label, ...computeMetrics(list) };
  });
  const avgDays = (list) => list.length
    ? parseFloat((list.reduce((s, x) => s + x.days, 0) / list.length).toFixed(1))
    : null;

  return {
    completedCount: completed.length,
    openCount: intel.filter(t => t.status === 'OPEN').length,
    unlockThreshold: 20,
    scoreOutcome: {
      points: scatter,
      correlation: r,
      correlationLabel: correlationLabel(r, withPct.length),
    },
    regimePerformance: {
      regimes,
      untaggedCount: completed.length - tagged.length,
    },
    strategyRegime: { combos: strategyRegime, best: bestCombo, worst: worstCombo },
    holdingPeriod: {
      buckets,
      avgDaysWinners: avgDays(timed.filter(x => x.t.pnl > 0)),
      avgDaysLosers:  avgDays(timed.filter(x => x.t.pnl <= 0)),
      untimedCount: completed.length - timed.length,
    },
  };
}

class AttributionService {
  getAttribution(profile = 'amol') {
    try {
      const tradesPath = path.join(__dirname, '../../profiles', profile, 'trades.json');
      if (!fs.existsSync(tradesPath)) {
        return { success: false, message: 'No trades file found for profile' };
      }
      const trades = JSON.parse(fs.readFileSync(tradesPath, 'utf8'));

      const intelTrades  = trades.filter(t => t.intelligence?.sourceFlow === 'opportunity');
      const manualTrades = trades.filter(t => !t.intelligence?.sourceFlow);

      const bands = [
        { band: '75+',   label: '75–100',   min: 75, max: 100 },
        { band: '60-74', label: '60–74',    min: 60, max: 74  },
        { band: '45-59', label: '45–59',    min: 45, max: 59  },
        { band: '<45',   label: 'Below 45', min: 0,  max: 44  },
      ];

      const scoreBands = bands.map(b => {
        const bandTrades = intelTrades.filter(t => {
          const s = t.intelligence?.opportunityScore;
          return s != null && s >= b.min && s <= b.max;
        });
        return { ...b, ...computeMetrics(bandTrades) };
      });

      return {
        success: true,
        data: {
          generatedAt: new Date().toISOString(),
          dataSource: 'LIVE',
          totalTrades: trades.length,
          intelTrades: {
            ...computeMetrics(intelTrades),
            openCount: intelTrades.filter(t => t.status === 'OPEN').length,
          },
          manualTrades: {
            ...computeMetrics(manualTrades),
            openCount: manualTrades.filter(t => t.status === 'OPEN').length,
          },
          scoreBands,
        },
      };
    } catch (err) {
      logger.error('[attribution] getAttribution error:', err.message);
      return { success: false, message: err.message };
    }
  }

  getOutcomes(profile = 'amol') {
    try {
      const tradesPath = path.join(__dirname, '../../profiles', profile, 'trades.json');
      if (!fs.existsSync(tradesPath)) {
        return { success: false, message: 'No trades file found for profile' };
      }
      const trades = JSON.parse(fs.readFileSync(tradesPath, 'utf8'));
      return {
        success: true,
        data: { generatedAt: new Date().toISOString(), dataSource: 'LIVE', ...computeOutcomeAnalysis(trades) },
      };
    } catch (err) {
      logger.error('[attribution] getOutcomes error:', err.message);
      return { success: false, message: err.message };
    }
  }
}


const instance = new AttributionService();
instance.computeOutcomeAnalysis = computeOutcomeAnalysis;
module.exports = instance;
