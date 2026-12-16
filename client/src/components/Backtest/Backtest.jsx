import ServerTools from '../Access/ServerTools';
import { useState, useEffect, useMemo } from 'react';
import { PageHeader, MetricCard as SharedMetricCard } from '../../design-system/components';
import { useChartPalette } from '../../design-system/charts';
import {
  Box, Paper, Typography, Grid,
  Button, TextField, MenuItem, Select, FormControl,
  InputLabel, CircularProgress, Chip,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Accordion, AccordionSummary, AccordionDetails, Alert, Tabs, Tab
} from '@mui/material';
import PlayArrow from '@mui/icons-material/PlayArrow';
import ExpandMore from '@mui/icons-material/ExpandMore';
import TrendingUp from '@mui/icons-material/TrendingUp';
import TrendingDown from '@mui/icons-material/TrendingDown';
import ShowChart from '@mui/icons-material/ShowChart';
import AccountBalance from '@mui/icons-material/AccountBalance';
import Speed from '@mui/icons-material/Speed';
import Warning from '@mui/icons-material/Warning';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Science from '@mui/icons-material/Science';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip as ReTooltip, ResponsiveContainer, ReferenceLine,
  BarChart, Bar, Cell
} from 'recharts';
import apiService from '../../services/api.service';
import ScopedBacktest from './ScopedBacktest';

const SYMBOLS = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'WIPRO', 'LT', 'BAJFINANCE', 'ADANIENT'];

const DATA_SOURCE_CONFIG = {
  HISTORICAL_KITE:   { label: 'HISTORICAL DATA (Kite)',           color: 'success', icon: <CheckCircle fontSize="small" /> },
  SYNTHETIC_DEMO:    { label: 'SYNTHETIC DATA — Demo Mode',       color: 'warning', icon: <Science fontSize="small" /> },
  SYNTHETIC_FALLBACK:{ label: 'SYNTHETIC DATA — Kite unavailable',color: 'warning', icon: <Warning fontSize="small" /> },
};

function MetricCard({ title, value, sub, color = 'primary.main', icon }) { return <SharedMetricCard label={title} value={value} detail={sub} color={color} icon={icon} />; }

function MetricsRow({ metrics, capital }) {
  if (!metrics) return null;
  const isPositive = metrics.netPnL >= 0;
  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 6, sm: 4, md: 2 }}>
        <MetricCard title="Total Trades" value={metrics.totalTrades} icon={<ShowChart />} color="primary.main" />
      </Grid>
      <Grid size={{ xs: 6, sm: 4, md: 2 }}>
        <MetricCard
          title="Win Rate"
          value={`${metrics.winRate}%`}
          sub={`${metrics.wins}W / ${metrics.losses}L`}
          icon={<TrendingUp />}
          color={metrics.winRate >= 50 ? 'success.main' : 'warning.main'}
        />
      </Grid>
      <Grid size={{ xs: 6, sm: 4, md: 2 }}>
        <MetricCard
          title="Net P&L"
          value={`₹${metrics.netPnL.toLocaleString('en-IN')}`}
          sub={`Avg ₹${((metrics.netPnL) / Math.max(1, metrics.totalTrades)).toFixed(0)} / trade`}
          icon={isPositive ? <TrendingUp /> : <TrendingDown />}
          color={isPositive ? 'success.main' : 'error.main'}
        />
      </Grid>
      <Grid size={{ xs: 6, sm: 4, md: 2 }}>
        <MetricCard
          title="Profit Factor"
          value={metrics.profitFactor}
          sub={`Gross P ₹${metrics.grossProfit.toLocaleString('en-IN')}`}
          icon={<AccountBalance />}
          color={metrics.profitFactor >= 1.5 ? 'success.main' : metrics.profitFactor >= 1 ? 'warning.main' : 'error.main'}
        />
      </Grid>
      <Grid size={{ xs: 6, sm: 4, md: 2 }}>
        <MetricCard
          title="Max Drawdown"
          value={`${metrics.maxDrawdownPct}%`}
          sub={`₹${metrics.maxDrawdown.toLocaleString('en-IN')}`}
          icon={<Warning />}
          color={metrics.maxDrawdownPct > 20 ? 'error.main' : metrics.maxDrawdownPct > 10 ? 'warning.main' : 'success.main'}
        />
      </Grid>
      <Grid size={{ xs: 6, sm: 4, md: 2 }}>
        <MetricCard
          title="Sharpe (Approx)"
          value={metrics.sharpeApprox}
          sub="Annualized est."
          icon={<Speed />}
          color={metrics.sharpeApprox >= 1 ? 'success.main' : metrics.sharpeApprox >= 0 ? 'warning.main' : 'error.main'}
        />
      </Grid>
    </Grid>
  );
}

function TradeTable({ trades = [] }) {
  if (!trades.length) return <Typography variant="body2" color="textSecondary" sx={{ p: 2 }}>No trades in this period.</Typography>;
  return (
    <TableContainer sx={{ overflowX: 'auto', '& table': { minWidth: 640 } }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>#</TableCell>
            <TableCell>Entry Date</TableCell>
            <TableCell>Exit Date</TableCell>
            <TableCell align="right">Entry ₹</TableCell>
            <TableCell align="right">Exit ₹</TableCell>
            <TableCell align="right">Qty</TableCell>
            <TableCell>Exit Reason</TableCell>
            <TableCell align="right">P&L</TableCell>
            <TableCell align="right">RSI@Entry</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {trades.map((t, i) => (
            <TableRow key={i} hover sx={{ borderLeft: `3px solid ${t.pnl >= 0 ? '#4caf50' : '#f44336'}` }}>
              <TableCell>{i + 1}</TableCell>
              <TableCell>{t.entryDate}</TableCell>
              <TableCell>{t.exitDate}</TableCell>
              <TableCell align="right">₹{t.entryPrice}</TableCell>
              <TableCell align="right">₹{t.exitPrice}</TableCell>
              <TableCell align="right">{t.qty}</TableCell>
              <TableCell>
                <Chip
                  label={t.exitReason}
                  size="small"
                  color={t.exitReason === 'TAKE_PROFIT' ? 'success' : t.exitReason === 'STOP_LOSS' ? 'error' : 'default'}
                  variant="outlined"
                />
              </TableCell>
              <TableCell align="right">
                <Typography variant="body2" sx={{ color: t.pnl >= 0 ? 'success.main' : 'error.main', fontWeight: "bold" }}>
                  {t.pnl >= 0 ? '+' : ''}₹{t.pnl}
                </Typography>
              </TableCell>
              <TableCell align="right">{t.rsiAtEntry != null ? t.rsiAtEntry?.toFixed(1) : '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default function Backtest(){return <><ScopedBacktest/><ServerTools><LegacyBacktest/></ServerTools></>;}

function LegacyBacktest() {
  const chart = useChartPalette();
  const [strategies, setStrategies] = useState([]);
  const [form, setForm] = useState({
    strategyId: '',
    symbol: 'RELIANCE',
    days: 180,
    capital: 100000,
    slippage: 0.1,
    brokerage: 20,
    outOfSamplePct: 20,
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [tradeTab, setTradeTab] = useState(0);

  useEffect(() => {
    apiService.get('/backtest/strategies')
      .then(res => setStrategies(res.data?.data || []))
      .catch(() => {});
  }, []);

  const handleRun = async () => {
    if (!form.strategyId) { setError('Please select a strategy.'); return; }
    setError('');
    setLoading(true);
    setResult(null);
    setTradeTab(0);
    try {
      const res = await apiService.post('/backtest/run', form);
      if (res.data?.success) {
        setResult(res.data.data);
      } else {
        setError(res.data?.message || 'Backtest failed');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Server error');
    } finally {
      setLoading(false);
    }
  };

  const { inSample, outOfSample, equity = [], splitDate, dataSource, capital: runCapital } = result || {};

  const inSampleMonthly = useMemo(() => {
    if (!inSample?.trades?.length) return [];
    const map = {};
    inSample.trades.forEach(t => {
      const mo = t.exitDate?.slice(0, 7) || '?';
      map[mo] = (map[mo] || 0) + (t.pnl || 0);
    });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
      .map(([month, pnl]) => ({ month, pnl: Math.round(pnl * 100) / 100 }));
  }, [inSample]);

  const srcConfig = DATA_SOURCE_CONFIG[dataSource] || DATA_SOURCE_CONFIG.SYNTHETIC_DEMO;
  const isHistorical = dataSource === 'HISTORICAL_KITE';

  // Overfitting warning: OOS win rate significantly worse than IS
  const overfitWarn = outOfSample && inSample &&
    (inSample.metrics.winRate - outOfSample.metrics.winRate) > 15;

  return (
    <Box>
      <PageHeader title="Backtesting" description="Evaluate historical or synthetic strategy simulations. Past outcomes do not predict future results." />

      {/* ── Data source banner — dynamic ── */}
      {!result && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          <strong>SIMULATION / ILLUSTRATIVE ONLY</strong> — In demo mode all results use synthetically generated price data, not real NSE historical candles. Win rates, Sharpe ratios and drawdown figures shown here are <strong>not evidence of real performance</strong>. A live Kite API key is required for real historical backtesting.
        </Alert>
      )}
      {result && (
        <Alert
          severity={isHistorical ? 'success' : 'warning'}
          icon={srcConfig.icon}
          sx={{ mb: 2 }}
        >
          {isHistorical
            ? <><strong>HISTORICAL BACKTEST</strong> — Results computed on real NSE daily candles from Kite Connect. In-sample window used for strategy evaluation; out-of-sample window is a held-out validation period.</>
            : <><strong>SIMULATION / ILLUSTRATIVE ONLY</strong> — Results based on synthetic price data ({srcConfig.label}). These numbers do <strong>not</strong> represent real historical performance.</>
          }
        </Alert>
      )}

      <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
        Simulate a strategy on historical data. The out-of-sample window is held out during strategy evaluation — a large gap between in-sample and out-of-sample metrics signals overfitting.
      </Typography>

      {/* ── Config Panel ── */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="h6" gutterBottom>Configuration</Typography>
        <Grid container spacing={2} sx={{ alignItems: "center" }}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Strategy</InputLabel>
              <Select
                value={form.strategyId}
                label="Strategy"
                onChange={e => setForm(f => ({ ...f, strategyId: e.target.value }))}
              >
                {strategies.map(s => (
                  <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Symbol</InputLabel>
              <Select
                value={form.symbol}
                label="Symbol"
                onChange={e => setForm(f => ({ ...f, symbol: e.target.value }))}
              >
                {SYMBOLS.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
            <TextField
              label="Days" type="number" size="small" fullWidth
              value={form.days}
              onChange={e => setForm(f => ({ ...f, days: parseInt(e.target.value) || 180 }))}
              slotProps={{ htmlInput: { min: 90, max: 730 } }}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
            <TextField
              label="OOS %" type="number" size="small" fullWidth
              value={form.outOfSamplePct}
              onChange={e => setForm(f => ({ ...f, outOfSamplePct: parseInt(e.target.value) || 0 }))}
              slotProps={{ htmlInput: { min: 0, max: 40, step: 5 } }}
              helperText="Out-of-sample %"
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 4, md: 2 }}>
            <TextField
              label="Capital (₹)" type="number" size="small" fullWidth
              value={form.capital}
              onChange={e => setForm(f => ({ ...f, capital: parseInt(e.target.value) || 100000 }))}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
            <TextField
              label="Slippage %" type="number" size="small" fullWidth
              value={form.slippage}
              onChange={e => setForm(f => ({ ...f, slippage: parseFloat(e.target.value) || 0 }))}
              slotProps={{ htmlInput: { step: 0.05, min: 0 } }}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
            <TextField
              label="Brokerage ₹" type="number" size="small" fullWidth
              value={form.brokerage}
              onChange={e => setForm(f => ({ ...f, brokerage: parseFloat(e.target.value) || 0 }))}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 4, md: 1 }}>
            <Button
              variant="contained" fullWidth
              startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <PlayArrow />}
              onClick={handleRun}
              disabled={loading}
              sx={{ height: 40 }}
            >
              {loading ? 'Running…' : 'Run'}
            </Button>
          </Grid>
        </Grid>

        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </Paper>

      {/* ── Results ── */}
      {result && inSample && (
        <>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2, flexWrap: "wrap" }}>
            <Typography variant="h6">{result.strategyName} — {result.symbol}</Typography>
            <Chip label={`${result.totalBars} bars`} size="small" variant="outlined" />
            <Chip
              label={srcConfig.label}
              size="small"
              color={isHistorical ? 'success' : 'warning'}
              icon={srcConfig.icon}
            />
            <Chip
              label={`${inSample.metrics.totalReturn >= 0 ? '+' : ''}${inSample.metrics.totalReturn}% IS return`}
              size="small"
              color={inSample.metrics.totalReturn >= 0 ? 'success' : 'error'}
            />
          </Box>

          {overfitWarn && (
            <Alert severity="error" sx={{ mb: 2 }}>
              <strong>Overfitting warning:</strong> In-sample win rate ({inSample.metrics.winRate}%) is {(inSample.metrics.winRate - outOfSample.metrics.winRate).toFixed(1)}pp higher than out-of-sample ({outOfSample.metrics.winRate}%). This strategy may be overfit to historical data.
            </Alert>
          )}

          {/* ── In-Sample Metrics ── */}
          <Paper sx={{ p: 2, mb: 2 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>In-Sample Training</Typography>
              <Chip label={`${inSample.fromDate} → ${inSample.toDate}`} size="small" sx={{ bgcolor: 'primary.dark' }} />
              <Chip label={`${inSample.bars} bars`} size="small" variant="outlined" />
            </Box>
            <MetricsRow metrics={inSample.metrics} capital={runCapital} />
          </Paper>

          {/* ── Out-of-Sample Metrics ── */}
          {outOfSample ? (
            <Paper sx={{ p: 2, mb: 2 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>Out-of-Sample Validation</Typography>
                <Chip label={`${outOfSample.fromDate} → ${outOfSample.toDate}`} size="small" sx={{ bgcolor: 'warning.dark' }} />
                <Chip label={`${outOfSample.bars} bars`} size="small" variant="outlined" />
                <Typography variant="caption" color="textSecondary">held-out period — not used in strategy evaluation</Typography>
              </Box>
              <MetricsRow metrics={outOfSample.metrics} capital={runCapital} />
            </Paper>
          ) : (
            <Alert severity="info" sx={{ mb: 2 }}>
              Out-of-sample period too short for a full evaluation (need 30+ bars). Increase days or reduce OOS %.
            </Alert>
          )}

          {/* ── Equity Curve ── */}
          <Paper sx={{ p: 2, mb: 3 }}>
            <Typography variant="h6" gutterBottom>
              Equity Curve
              {splitDate && (
                <Typography component="span" variant="caption" color="textSecondary" sx={{ ml: 1 }}>
                  — dashed line marks out-of-sample start ({splitDate})
                </Typography>
              )}
            </Typography>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={equity} margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="eqGradIS" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={chart.primary} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={chart.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: chart.text }} tickCount={6} />
                <YAxis tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 10, fill: chart.text }} />
                <ReTooltip
                  contentStyle={chart.tooltip} labelStyle={{ color: chart.text }} itemStyle={{ color: chart.foreground }}
                  formatter={(v, _n, props) => [
                    `₹${v.toLocaleString('en-IN')}`,
                    props.payload?.period === 'out-of-sample' ? 'OOS Equity' : 'IS Equity',
                  ]}
                />
                <ReferenceLine y={runCapital} stroke={chart.text} strokeDasharray="4 4"
                  label={{ value: 'Start', fill: chart.text, fontSize: 10 }} />
                {splitDate && (
                  <ReferenceLine x={splitDate} stroke={chart.attention} strokeDasharray="6 3"
                    label={{ value: 'OOS', fill: chart.attention, fontSize: 10, position: 'insideTopRight' }} />
                )}
                <Area
                  type="monotone" dataKey="value"
                  stroke={chart.primary} fill="url(#eqGradIS)" strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Paper>

          {/* ── Monthly P&L (in-sample) ── */}
          {inSampleMonthly.length > 0 && (
            <Paper sx={{ p: 2, mb: 3 }}>
              <Typography variant="h6" gutterBottom>Monthly P&L — In-Sample</Typography>
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={inSampleMonthly} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: chart.text }} />
                  <YAxis tickFormatter={v => `₹${v}`} tick={{ fontSize: 10, fill: chart.text }} />
                  <ReTooltip
                    contentStyle={chart.tooltip} labelStyle={{ color: chart.text }} itemStyle={{ color: chart.foreground }}
                    formatter={(v) => [`₹${v}`, 'P&L']}
                  />
                  <ReferenceLine y={0} stroke={chart.grid} />
                  <Bar dataKey="pnl" radius={[3, 3, 0, 0]}>
                    {inSampleMonthly.map((d, i) => (
                      <Cell key={i} fill={d.pnl >= 0 ? chart.positive : chart.negative} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Paper>
          )}

          {/* ── Trade Log ── */}
          <Accordion defaultExpanded={false}>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography variant="h6">
                Trade Log — {outOfSample ? 'In-Sample' : ''} {inSample.trades.length} trades
                {outOfSample ? ` / Out-of-Sample ${outOfSample.trades.length} trades` : ''}
              </Typography>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 0 }}>
              {outOfSample ? (
                <>
                  <Tabs variant="scrollable" scrollButtons="auto" value={tradeTab} onChange={(_, v) => setTradeTab(v)} sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
                    <Tab label={`In-Sample (${inSample.trades.length})`} />
                    <Tab label={`Out-of-Sample (${outOfSample.trades.length})`} />
                  </Tabs>
                  {tradeTab === 0 && <TradeTable trades={inSample.trades} />}
                  {tradeTab === 1 && <TradeTable trades={outOfSample.trades} />}
                </>
              ) : (
                <TradeTable trades={inSample.trades} />
              )}
            </AccordionDetails>
          </Accordion>
        </>
      )}

      {!result && !loading && (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <ShowChart sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
          <Typography variant="h6" color="textSecondary">Configure and run a backtest to see results</Typography>
          <Typography variant="body2" color="textDisabled" sx={{ mt: 1 }}>
            Set OOS % to 0 for a full-window backtest, or 10–30% to hold out a validation period.
          </Typography>
        </Paper>
      )}
    </Box>
  );
}
