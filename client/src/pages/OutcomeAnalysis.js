import React from 'react';
import { useChartPalette } from '../design-system/charts';
import {
  Box, Typography, Card, CardContent, Chip, Alert, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Divider,
} from '@mui/material';
import {
  ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip as RTooltip,
  ReferenceLine, ResponsiveContainer,
} from 'recharts';

const SAMPLE_COLORS = {
  'Strong personal dataset': '#4caf50',
  'Meaningful personal evidence': '#66bb6a',
  'Useful directional evidence': '#ffa726',
  'Early evidence': '#ff7043',
  'Very low sample — directional only': '#ef5350',
  'No data yet': '#757575',
};
const REGIME_COLORS = { LOW: '#4caf50', NORMAL: '#42a5f5', HIGH: '#ffa726', EXTREME: '#ef5350' };

const money = (v) => (v != null ? `₹${v.toFixed(2)}` : '—');
const pnlColor = (v) => (v > 0 ? '#4caf50' : v < 0 ? '#ef5350' : 'inherit');
const dash = <Typography variant="caption" sx={{ color: 'text.disabled' }}>—</Typography>;

function SampleBadge({ label }) {
  const color = SAMPLE_COLORS[label] || '#757575';
  return (
    <Chip
      label={label}
      size="small"
      sx={{ fontSize: '0.62rem', height: 18, bgcolor: color + '22', color, border: `1px solid ${color}44` }}
    />
  );
}

function RegimeChip({ regime, small }) {
  const c = REGIME_COLORS[regime] || '#757575';
  return (
    <Chip
      label={regime}
      size="small"
      sx={{ fontWeight: 700, fontSize: small ? '0.6rem' : '0.65rem', height: small ? 16 : 20, bgcolor: c + '22', color: c }}
    />
  );
}

function MetricsTable({ rows, firstHeader, renderFirst }) {
  const headers = [firstHeader, 'Trades', 'Win Rate', 'Avg P&L', 'Profit Factor', 'Evidence Quality'];
  return (
    <TableContainer component={Paper} variant="outlined" sx={{ mb: 2, overflowX: "auto", "& table": { minWidth: 640 } }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {headers.map((h, i) => (
              <TableCell key={h} align={i === 0 || i === 5 ? 'left' : 'right'} sx={{ fontWeight: 700, fontSize: '0.72rem' }}>{h}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i} hover>
              <TableCell sx={{ fontSize: '0.78rem' }}>{renderFirst(r)}</TableCell>
              <TableCell align="right" sx={{ fontSize: '0.78rem' }}>{r.count > 0 ? r.count : dash}</TableCell>
              <TableCell align="right" sx={{ fontSize: '0.78rem' }}>{r.count > 0 && r.winRate != null ? `${r.winRate}%` : dash}</TableCell>
              <TableCell align="right" sx={{ fontSize: '0.78rem', color: pnlColor(r.avgPnl), fontWeight: 600 }}>{r.count > 0 ? money(r.avgPnl) : dash}</TableCell>
              <TableCell align="right" sx={{ fontSize: '0.78rem' }}>{r.count > 0 && r.profitFactor != null ? r.profitFactor : dash}</TableCell>
              <TableCell>
                {r.count > 0
                  ? <SampleBadge label={r.sampleLabel} />
                  : <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.68rem' }}>No trades yet</Typography>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function SectionTitle({ title, sub }) {
  return (
    <Box sx={{ mb: 1.5 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{title}</Typography>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>{sub}</Typography>
    </Box>
  );
}

function ScatterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <Paper variant="outlined" sx={{ p: 1 }}>
      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>{p.symbol} · {p.strategy}</Typography>
      <Typography variant="caption" sx={{ display: 'block' }}>Score {p.score} → {p.pnlPct}% ({money(p.pnl)})</Typography>
    </Paper>
  );
}

export default function OutcomeAnalysis({ outcomes }) {
  const chart = useChartPalette();
  if (!outcomes) return null;
  const { completedCount, unlockThreshold, scoreOutcome, regimePerformance, strategyRegime, holdingPeriod } = outcomes;
  const pts = scoreOutcome.points.filter(p => p.pnlPct != null);
  const { best, worst } = strategyRegime;

  return (
    <Box sx={{ mt: 4 }}>
      <Divider sx={{ mb: 3 }} />
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>Outcome Analysis</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
        Intelligence-sourced paper trades only. Which scores, regimes, strategies and holding periods actually worked?
      </Typography>

      {completedCount < unlockThreshold && (
        <Alert severity="info" sx={{ mb: 2, fontSize: '0.78rem' }}>
          {completedCount} of {unlockThreshold} completed intelligence trades. Treat the patterns below as anecdotal until you reach {unlockThreshold}+.
        </Alert>
      )}

      <SectionTitle title="Score → Outcome" sub="Each dot is a completed trade: Opportunity Score at entry vs % return." />
      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          {pts.length === 0 ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>No completed intelligence trades yet.</Typography>
          ) : (
            <>
              <Box sx={{ height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 8, right: 16, bottom: 16, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} />
                    <XAxis type="number" dataKey="score" name="Score" domain={['dataMin - 5', 'dataMax + 5']} tick={{ fontSize: 11, fill: chart.text }} label={{ value: 'Opportunity Score', position: 'insideBottom', offset: -8, fontSize: 11 }} />
                    <YAxis type="number" dataKey="pnlPct" name="Return %" unit="%" tick={{ fontSize: 11, fill: chart.text }} />
                    <ZAxis range={[60, 60]} />
                    <ReferenceLine y={0} stroke={chart.text} />
                    <RTooltip cursor={{ strokeDasharray: '3 3' }} content={<ScatterTooltip />} />
                    <Scatter data={pts.filter(p => p.pnlPct >= 0)} fill={chart.positive} />
                    <Scatter data={pts.filter(p => p.pnlPct < 0)} fill={chart.negative} />
                  </ScatterChart>
                </ResponsiveContainer>
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Correlation (score vs return): <b>{scoreOutcome.correlation ?? '—'}</b> — {scoreOutcome.correlationLabel}
              </Typography>
            </>
          )}
        </CardContent>
      </Card>

      <SectionTitle title="Regime Performance" sub="Outcomes grouped by India VIX at entry: LOW <15, NORMAL 15–20, HIGH 20–25, EXTREME 25+." />
      <MetricsTable rows={regimePerformance.regimes} firstHeader="VIX Regime" renderFirst={r => <RegimeChip regime={r.regime} />} />
      {regimePerformance.untaggedCount > 0 && (
        <Typography variant="caption" sx={{ color: 'text.disabled', display: 'block', mb: 3, mt: -1 }}>
          {regimePerformance.untaggedCount} trade{regimePerformance.untaggedCount > 1 ? 's' : ''} excluded: placed before VIX-at-entry was recorded.
        </Typography>
      )}

      <SectionTitle title="Strategy × Regime" sub="Which strategy works in which volatility regime? Sorted by avg P&L." />
      {strategyRegime.combos.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>No regime-tagged trades yet.</Typography>
      ) : (
        <>
          <MetricsTable
            rows={strategyRegime.combos}
            firstHeader="Strategy · Regime"
            renderFirst={r => (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <span>{r.strategy}</span>
                <RegimeChip regime={r.regime} small />
              </Box>
            )}
          />
          {best && (
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 3, mt: -1 }}>
              Provisional best: <b>{best.strategy}</b> in {best.regime} ({money(best.avgPnl)} avg, n={best.count}).
              {worst && <> Weakest: <b>{worst.strategy}</b> in {worst.regime} ({money(worst.avgPnl)} avg, n={worst.count}).</>}
            </Typography>
          )}
        </>
      )}

      <SectionTitle title="Holding Period" sub="Does time in trade relate to outcome?" />
      <MetricsTable rows={holdingPeriod.buckets} firstHeader="Duration" renderFirst={r => r.label} />
      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: -1 }}>
        Avg hold — winners: {holdingPeriod.avgDaysWinners != null ? `${holdingPeriod.avgDaysWinners}d` : '—'} · losers: {holdingPeriod.avgDaysLosers != null ? `${holdingPeriod.avgDaysLosers}d` : '—'}
        {holdingPeriod.untimedCount > 0 && ` · ${holdingPeriod.untimedCount} trade${holdingPeriod.untimedCount > 1 ? 's' : ''} excluded (no exit timestamp)`}
      </Typography>
    </Box>
  );
}
