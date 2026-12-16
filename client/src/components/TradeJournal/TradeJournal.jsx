import { useState, useEffect, useMemo, useCallback } from 'react';
import { PageHeader, MetricCard as SharedMetricCard } from '../../design-system/components';
import { useChartPalette } from '../../design-system/charts';
import {
  Box, Paper, Typography, Grid, Chip, Button,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  FormControl, InputLabel, Select, MenuItem, TextField,
  ToggleButton, ToggleButtonGroup, Tooltip,
  Tab, Tabs, IconButton
} from '@mui/material';
import TrendingUp from '@mui/icons-material/TrendingUp';
import TrendingDown from '@mui/icons-material/TrendingDown';
import ShowChart from '@mui/icons-material/ShowChart';
import CheckCircle from '@mui/icons-material/CheckCircle';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import Download from '@mui/icons-material/Download';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import {usePrivateScope} from '../../services/PrivateQueryProvider';
import ScopedPaperLedger from '../PaperTradingDashboard/ScopedPaperLedger';
import { PaperPortfolioPanel, PaperTradeDialog } from './PaperPortfolio';
import { getActiveProfile } from '../../services/activeProfile';
import { XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip,
  ResponsiveContainer, ReferenceLine, Area, AreaChart
} from 'recharts';
import apiService from '../../services/api.service';

// ── helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
}
function fmtRupee(n) {
  return `₹${Number(n).toFixed(2)}`;
}

// ── sub-components ───────────────────────────────────────────────────────────

function StatCard({ title, value, sub, color = 'primary.main', icon }) { return <SharedMetricCard label={title} value={value} detail={sub} color={color} icon={icon} />; }

function EquityCurve({ trades }) {
  const chart = useChartPalette();
  const data = useMemo(() => {
    const sorted = [...trades]
      .filter(t => t.status === 'COMPLETE' && t.pnl !== undefined)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    let cumulative = 0;
    return sorted.map((t, i) => {
      cumulative += t.pnl || 0;
      return {
        name: `#${i + 1}`,
        date: fmtDate(t.createdAt),
        pnl: Math.round(cumulative * 100) / 100,
        tradePnL: Math.round((t.pnl || 0) * 100) / 100,
        symbol: t.tradingSymbol,
      };
    });
  }, [trades]);

  if (data.length === 0) return null;

  const isPositive = data[data.length - 1]?.pnl >= 0;
  const color = isPositive ? chart.positive : chart.negative;

  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" gutterBottom>Equity Curve</Typography>
      <Typography variant="caption" color="textSecondary" sx={{ mb: 1, display: 'block' }}>
        Cumulative P&amp;L across {data.length} completed trades
      </Typography>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={data} margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
          <defs>
            <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: chart.text }} />
          <YAxis tickFormatter={v => `₹${v}`} tick={{ fontSize: 11, fill: chart.text }} />
          <ReTooltip
            contentStyle={chart.tooltip} labelStyle={{ color: chart.text }} itemStyle={{ color: chart.foreground }}
            formatter={(val, name) => [fmtRupee(val), name === 'pnl' ? 'Cumulative P&L' : 'Trade P&L']}
            labelFormatter={(label, payload) => {
              const p = payload?.[0]?.payload;
              return p ? `${p.symbol} — ${p.date}` : label;
            }}
          />
          <ReferenceLine y={0} stroke={chart.grid} strokeDasharray="4 4" />
          <Area type="monotone" dataKey="pnl" stroke={color} fill="url(#pnlGrad)"
            strokeWidth={2} dot={{ r: 3, fill: color }} activeDot={{ r: 5 }} />
        </AreaChart>
      </ResponsiveContainer>
    </Paper>
  );
}

function StrategyTable({ trades }) {
  const rows = useMemo(() => {
    const map = {};
    trades.filter(t => t.status === 'COMPLETE').forEach(t => {
      const k = t.strategyName || 'Manual';
      if (!map[k]) map[k] = { name: k, trades: 0, wins: 0, losses: 0, pnl: 0 };
      map[k].trades++;
      if ((t.pnl || 0) > 0) map[k].wins++; else map[k].losses++;
      map[k].pnl += t.pnl || 0;
    });
    return Object.values(map).sort((a, b) => b.pnl - a.pnl);
  }, [trades]);

  if (rows.length === 0) return null;

  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" gutterBottom>Strategy Performance</Typography>
      <TableContainer sx={{ overflowX: 'auto', '& table': { minWidth: 640 } }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Strategy</TableCell>
              <TableCell align="center">Trades</TableCell>
              <TableCell align="center">Win Rate</TableCell>
              <TableCell align="right">Net P&amp;L</TableCell>
              <TableCell align="right">Avg P&amp;L</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map(r => (
              <TableRow key={r.name} hover>
                <TableCell>
                  <Typography variant="body2" sx={{ fontWeight: "medium" }}>{r.name}</Typography>
                </TableCell>
                <TableCell align="center">{r.trades}</TableCell>
                <TableCell align="center">
                  <Chip
                    label={`${Math.round((r.wins / r.trades) * 100)}%`}
                    size="small"
                    color={r.wins / r.trades >= 0.6 ? 'success' : r.wins / r.trades >= 0.4 ? 'warning' : 'error'}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell align="right">
                  <Typography
                    variant="body2" sx={{ color: r.pnl >= 0 ? 'success.main' : 'error.main', fontWeight: "bold" }}
                  >
                    {fmtRupee(r.pnl)}
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Typography
                    variant="caption"
                    sx={{ color: (r.pnl / r.trades) >= 0 ? 'success.main' : 'error.main' }}
                  >
                    {fmtRupee(r.pnl / r.trades)}
                  </Typography>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

// ── main component ────────────────────────────────────────────────────────────

export default function TradeJournal() {
  const {mode}=usePrivateScope();
  return <Box>
    <PageHeader title="Trade journal" description="Review your recorded manual paper trades."/>
    <ScopedPaperLedger review/>
    {['demo','live'].includes(mode)&&<LegacyTradeJournal/>}
  </Box>;
}

function LegacyTradeJournal() {
  const scope=usePrivateScope();
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tradeTab, setTradeTab] = useState('paper'); // 'paper' | 'live' | 'all'

  // Filters
  const [filterStatus, setFilterStatus] = useState('ALL');     // ALL | WIN | LOSS | OPEN
  const [filterStrategy, setFilterStrategy] = useState('');
  const [filterSymbol, setFilterSymbol] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [dialog, setDialog] = useState(null);          // { mode, trade }
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(() => {
    return apiService.getJournalTrades(getActiveProfile())
      .then(res => setTrades(res.data?.trades || res.data?.data || []))
      .catch(err => console.error('Journal load error:', err))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const changed = () => { void scope.client.invalidateQueries({queryKey:['private',scope.subject,scope.mode,'paper']}); setDialog(null); setRefreshKey(k => k + 1); load(); };
  const findTrade = (id) => trades.find(t => t._id === id);
  const deleteTrade = async (id) => {
    const t = findTrade(id);
    if (!window.confirm(`Delete this paper trade${t ? ` (${t.tradingSymbol})` : ''}? This removes it from your history and restores the virtual cash.`)) return;
    try { await apiService.delete(`/paper/trades/${id}?profile=${getActiveProfile()}`); changed(); }
    catch (e) { window.alert(e.response?.data?.message || 'Could not delete'); }
  };
  const openDialog = (mode, id) => setDialog({ mode, trade: id ? findTrade(id) : undefined });

  // ── Tab filter ─────────────────────────────────────────────────────────────
  const tabTrades = useMemo(() => {
    if (tradeTab === 'paper') return trades.filter(t => t.isPaperTrade !== false);
    if (tradeTab === 'live')  return trades.filter(t => t.isPaperTrade === false);
    return trades;
  }, [trades, tradeTab]);

  // ── Computed stats ─────────────────────────────────────────────────────────
  const { completed, open, wins, netPnL, avgPnL } = useMemo(() => {
    const c = tabTrades.filter(t => t.status === 'COMPLETE');
    const o = tabTrades.filter(t => t.status === 'OPEN');
    const w = c.filter(t => (t.pnl || 0) > 0);
    const net = c.reduce((s, t) => s + (t.pnl || 0), 0);
    return { completed: c, open: o, wins: w, netPnL: net, avgPnL: c.length ? net / c.length : 0 };
  }, [tabTrades]);

  // ── Strategy list for filter dropdown ─────────────────────────────────────
  const strategies = useMemo(() => {
    return [...new Set(tabTrades.map(t => t.strategyName).filter(Boolean))].sort();
  }, [tabTrades]);

  const symbols = useMemo(() => {
    return [...new Set(tabTrades.map(t => t.tradingSymbol).filter(Boolean))].sort();
  }, [tabTrades]);

  // ── Filtered trades ────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    return tabTrades.filter(t => {
      if (filterStatus === 'WIN' && (t.pnl || 0) <= 0) return false;
      if (filterStatus === 'LOSS' && (t.pnl || 0) >= 0) return false;
      if (filterStatus === 'OPEN' && t.status !== 'OPEN') return false;
      if (filterStrategy && t.strategyName !== filterStrategy) return false;
      if (filterSymbol && t.tradingSymbol !== filterSymbol) return false;
      if (dateFrom && new Date(t.createdAt) < new Date(dateFrom)) return false;
      if (dateTo && new Date(t.createdAt) > new Date(dateTo + 'T23:59:59')) return false;
      return true;
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [tabTrades, filterStatus, filterStrategy, filterSymbol, dateFrom, dateTo]);

  const exportCSV = () => {
    const headers = ['Date','Symbol','Exchange','Strategy','Type','Qty','Entry','Exit','Status','P&L','P&L%','Paper'];
    const rows = filtered.map(t => [
      new Date(t.createdAt).toLocaleDateString('en-IN'),
      t.tradingSymbol, t.exchange, t.strategyName || '',
      t.transactionType, t.quantity,
      t.entryPrice ?? '', t.exitPrice ?? '',
      t.status, t.pnl ?? '', t.pnlPercentage ?? '',
      t.isPaperTrade ? 'Yes' : 'No'
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `trades_${tradeTab}_${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  if (loading) {
    return <Box sx={{ p: 3 }}><Typography>Loading journal…</Typography></Box>;
  }

  return (
    <Box>

      {tradeTab !== 'live' && (
        <PaperPortfolioPanel
          refreshKey={refreshKey}
          onNew={() => openDialog('new')}
          onClose={(id) => openDialog('close', id)}
          onEdit={(id) => openDialog('edit', id)}
          onDelete={deleteTrade}
        />
      )}
      <PaperTradeDialog state={dialog} onDone={changed} onCancel={() => setDialog(null)} />
      {/* ── Paper / Live / All tabs ── */}
      <Tabs variant="scrollable" scrollButtons="auto"
        value={tradeTab}
        onChange={(_, v) => { setTradeTab(v); setFilterStrategy(''); setFilterSymbol(''); }}
        sx={{ mb: 2 }}
      >
        <Tab value="paper" label={`Paper Trades (${trades.filter(t => t.isPaperTrade !== false).length})`} />
        <Tab value="live"  label={`Live Trades (${trades.filter(t => t.isPaperTrade === false).length})`} />
        <Tab value="all"   label={`All (${trades.length})`} />
      </Tabs>

      {/* ── Stat cards ── */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
          <StatCard
            title="Total Trades"
            value={tabTrades.length}
            icon={<ShowChart fontSize="large" />}
            color="primary.main"
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
          <StatCard
            title="Completed"
            value={completed.length}
            icon={<CheckCircle fontSize="large" />}
            color="info.main"
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
          <StatCard
            title="Win Rate"
            value={completed.length > 0 ? `${Math.round((wins.length / completed.length) * 100)}%` : '—'}
            sub={`${wins.length} wins / ${completed.length - wins.length} losses`}
            icon={<TrendingUp fontSize="large" />}
            color="success.main"
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
          <StatCard
            title="Net P&L"
            value={fmtRupee(netPnL)}
            sub={`Avg ${fmtRupee(avgPnL)} / trade`}
            icon={netPnL >= 0 ? <TrendingUp fontSize="large" /> : <TrendingDown fontSize="large" />}
            color={netPnL >= 0 ? 'success.main' : 'error.main'}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
          <StatCard
            title="Open Positions"
            value={open.length}
            icon={<RadioButtonUnchecked fontSize="large" />}
            color="warning.main"
          />
        </Grid>
      </Grid>

      {/* ── Equity curve + strategy table ── */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 7 }}>
          <EquityCurve trades={tabTrades} />
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <StrategyTable trades={tabTrades} />
        </Grid>
      </Grid>

      {/* ── Trades table with filters ── */}
      <Paper sx={{ p: 2 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1, mb: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography variant="h6">All Trades</Typography>
            <Button size="small" variant="outlined" startIcon={<Download />} onClick={exportCSV}>
              CSV
            </Button>
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
            <ToggleButtonGroup
              value={filterStatus}
              exclusive
              onChange={(_, v) => v && setFilterStatus(v)}
              size="small"
            >
              <ToggleButton value="ALL">All</ToggleButton>
              <ToggleButton value="WIN" sx={{ color: 'success.main' }}>Wins</ToggleButton>
              <ToggleButton value="LOSS" sx={{ color: 'error.main' }}>Losses</ToggleButton>
              <ToggleButton value="OPEN" sx={{ color: 'warning.main' }}>Open</ToggleButton>
            </ToggleButtonGroup>

            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Strategy</InputLabel>
              <Select value={filterStrategy} label="Strategy" onChange={e => setFilterStrategy(e.target.value)}>
                <MenuItem value="">All Strategies</MenuItem>
                {strategies.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>Symbol</InputLabel>
              <Select value={filterSymbol} label="Symbol" onChange={e => setFilterSymbol(e.target.value)}>
                <MenuItem value="">All</MenuItem>
                {symbols.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
              </Select>
            </FormControl>

            <TextField
              label="From" type="date" size="small" value={dateFrom}
              onChange={e => setDateFrom(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ width: 140 }}
            />
            <TextField
              label="To" type="date" size="small" value={dateTo}
              onChange={e => setDateTo(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ width: 140 }}
            />
          </Box>
        </Box>

        <Typography variant="caption" color="textSecondary" sx={{ mb: 1, display: 'block' }}>
          Showing {filtered.length} of {tabTrades.length} trades
        </Typography>

        <TableContainer sx={{ overflowX: 'auto', '& table': { minWidth: 640 } }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Symbol</TableCell>
                <TableCell>Strategy</TableCell>
                <TableCell>Type</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell align="right">Entry</TableCell>
                <TableCell align="right">Exit</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">P&amp;L</TableCell>
                <TableCell align="right">P&amp;L %</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    No trades match the current filters
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map(trade => (
                  <TableRow key={trade._id} hover
                    sx={{ borderLeft: `3px solid ${trade.status === 'OPEN' ? '#ff9800' : (trade.pnl || 0) >= 0 ? '#4caf50' : '#f44336'}` }}
                  >
                    <TableCell>
                      <Typography variant="body2">{fmtDate(trade.createdAt)}</Typography>
                      <Typography variant="caption" color="textSecondary">
                        {new Date(trade.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Typography variant="body2" sx={{ fontWeight: "bold" }}>{trade.tradingSymbol}</Typography>
                        {trade.intelligence?.sourceFlow === 'opportunity' && (
                          <Tooltip title={`AI Signal — Score: ${trade.intelligence.opportunityScore ?? '?'}/100 · ${trade.intelligence.matchedStrategy || 'Quick Trade'}`}>
                            <Chip label="AI" size="small" sx={{ fontSize: '0.55rem', height: 14, bgcolor: 'rgba(66,165,245,0.18)', color: '#42a5f5', cursor: 'default', px: 0.3 }} />
                          </Tooltip>
                        )}
                      </Box>
                      <Typography variant="caption" color="textSecondary">{trade.exchange}</Typography>
                    </TableCell>
                    <TableCell>
                      <Tooltip title={trade.strategyName || 'Manual'}>
                        <Typography variant="body2" noWrap sx={{ maxWidth: 130 }}>
                          {trade.strategyName || '—'}
                        </Typography>
                      </Tooltip>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={trade.transactionType}
                        color={trade.transactionType === 'BUY' ? 'success' : 'error'}
                        size="small" variant="outlined"
                      />
                    </TableCell>
                    <TableCell align="right">{trade.quantity}</TableCell>
                    <TableCell align="right">
                      {trade.entryPrice ? fmtRupee(trade.entryPrice) : '—'}
                    </TableCell>
                    <TableCell align="right">
                      {trade.exitPrice ? fmtRupee(trade.exitPrice) : '—'}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={trade.status}
                        size="small"
                        color={trade.status === 'COMPLETE' ? 'success' : trade.status === 'OPEN' ? 'warning' : 'default'}
                      />
                    </TableCell>
                    <TableCell align="right">
                      {trade.status === 'COMPLETE' && (
                        <Typography
                          variant="body2" sx={{ color: (trade.pnl || 0) >= 0 ? 'success.main' : 'error.main', fontWeight: "bold" }}
                        >
                          {fmtRupee(trade.pnl || 0)}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {trade.status === 'COMPLETE' && trade.pnlPercentage !== undefined && (
                        <Chip
                          label={`${Number(trade.pnlPercentage).toFixed(2)}%`}
                          size="small"
                          color={(trade.pnlPercentage || 0) >= 0 ? 'success' : 'error'}
                        />
                      )}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {trade.isPaperTrade !== false && (<>
                        {trade.status === 'OPEN' && (
                          <Tooltip title="Sell / close"><IconButton size="small" onClick={() => openDialog('close', trade._id)}><CheckCircleOutlineOutlined fontSize="small" /></IconButton></Tooltip>
                        )}
                        <Tooltip title="Edit"><IconButton size="small" onClick={() => openDialog('edit', trade._id)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                        <Tooltip title="Delete"><IconButton size="small" onClick={() => deleteTrade(trade._id)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                      </>)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
