import ScopedPage from '../Access/ScopedPage';
import { writeAccountWatchlist } from '../../services/accountWatchlist';
import { readScopedResearch } from '../../services/scopedResearch';
import TodayBrief from '../../account/TodayBrief.jsx';
import React, { useState } from 'react';
import {
  Box, Grid, Card, CardContent, Typography, Chip, Divider,
  Button, Alert, Skeleton, Paper, Collapse, Tooltip, List, ListItem,
  ListItemText, ListItemIcon
} from '@mui/material';
import {
  TrendingUp, TrendingFlat, Search, Radar as RadarIcon,
  GridView, NotificationsActive, ArrowForward, LightbulbOutlined,
  WbSunny, Refresh, ErrorOutlineOutlined, WarningAmber,
  ExpandMore, ExpandLess, ChangeHistory, InfoOutlined, FiberNewOutlined
} from '@mui/icons-material';
import { useNavigate } from 'react-router';
import apiService from '../../services/api.service';
import { usePrivateQuery, usePrivateScope } from '../../services/PrivateQueryProvider';
import { confirmPrivateWrite, invalidatePrivateFeatures } from '../../services/privateQuery';
import { track } from '../../services/usage';
import BrokerConnection from '../Settings/BrokerConnection';
import { PageHeader, MetricCard, PercentChange, PriceDisplay, StatePanel } from '../../design-system/components';

// ── small shared atoms ──────────────────────────────────────────────────────

function RegimePill({ condition }) {
  if (!condition) return null;
  const map = {
    VERY_LOW:  { label: 'Very Low', color: 'success' },
    LOW:       { label: 'Low',      color: 'success' },
    NORMAL:    { label: 'Normal',   color: 'primary' },
    ELEVATED:  { label: 'Elevated', color: 'warning' },
    HIGH:      { label: 'High',     color: 'error'   },
    EXTREME:   { label: 'Extreme',  color: 'error'   },
  };
  const { label, color } = map[condition] || { label: condition, color: 'default' };
  return <Chip label={label} color={color} size="small" variant="outlined" sx={{ fontWeight: 'bold', fontSize: '0.7rem' }} />;
}

function SentimentPill({ sentiment }) {
  if (!sentiment) return null;
  const map = {
    BULLISH: { label: '▲ Bullish', color: 'success' },
    BEARISH: { label: '▼ Bearish', color: 'error' },
    MIXED:   { label: '↔ Mixed',  color: 'warning' },
    NEUTRAL: { label: '— Neutral', color: 'default' },
  };
  const { label, color } = map[sentiment] || { label: sentiment, color: 'default' };
  return <Chip label={label} color={color} size="small" sx={{ fontWeight: 'bold', fontSize: '0.7rem' }} />;
}

function SectionLabel({ children }) {
  return (
    <Typography variant="overline"
      sx={{ color: "text.secondary", display: 'block', mb: 1, letterSpacing: 1.5, fontSize: '0.68rem' }}>
      {children}
    </Typography>
  );
}

// ── Market strip ────────────────────────────────────────────────────────────

function IndexInline({ label, data }) {
  if (!data) return null;
  return (
    <Box sx={{ display: "flex", gap: 0.75, alignItems: "baseline" }}>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>{label}</Typography>
      <Typography variant="body2" sx={{ fontWeight: "bold" }}>
        {data.price?.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
      </Typography>
      <PercentChange value={data.changePct} />
    </Box>
  );
}

function MarketStrip({ market }) {
  if (!market) return null;
  const { nifty, bankNifty, regime, marketSentiment, marketDataSource } = market;
  return (
    <Paper variant="outlined" sx={{ p: 1.5, mb: 2.5 }}>
      <Box sx={{ display: "flex", gap: 3, alignItems: "center", flexWrap: "wrap" }}>
        <IndexInline label="NIFTY 50" data={nifty} />
        <IndexInline label="BANK NIFTY" data={bankNifty} />
        <Box sx={{ display: "flex", gap: 0.75, alignItems: "center" }}>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>India VIX</Typography>
          <Typography variant="body2" sx={{ fontWeight: "bold" }}>{regime?.vix?.toFixed(1) ?? '—'}</Typography>
          <RegimePill condition={regime?.condition} />
          {regime?.trend && regime.trend !== 'STABLE' && (
            <Chip label={regime.trend === 'RISING' ? 'VIX ↑' : 'VIX ↓'} size="small" variant="outlined"
              color={regime.trend === 'RISING' ? 'warning' : 'success'} sx={{ fontSize: '0.65rem' }} />
          )}
        </Box>
        <SentimentPill sentiment={marketSentiment} />
        {marketDataSource && (
          <Typography variant="caption" sx={{ color: "text.disabled", ml: 'auto' }}>{marketDataSource}</Typography>
        )}
      </Box>
      {regime?.recommendation && (
        <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.75 }}>
          {regime.recommendation}
        </Typography>
      )}
    </Paper>
  );
}

// ── Needs attention ─────────────────────────────────────────────────────────

const SIG_COLOR = { high: 'error.main', medium: 'warning.main', low: 'text.secondary' };
const SIGNAL_COLOR = { positive: 'success', risk: 'error', neutral: 'default' };
const CHANGE_TYPE_LABEL = {
  rsi_zone: 'RSI', volume_band: 'Volume', trend_bias: 'Trend', macd_flip: 'MACD', vwap_cross: 'VWAP',
};

// Optional, lightweight: "Was this useful?" -> (if yes) "Would you have noticed this yourself?"
function UsefulnessPrompt({ symbol }) {
  const [step, setStep] = useState('ask'); // ask | noticed | done
  const answer = (event, next) => { track(event, { symbol }); setStep(next); };
  if (step === 'done') return <Typography variant="caption" sx={{ color: "text.disabled", display: "block", mt: 1 }}>Thanks - noted.</Typography>;
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 1.25, flexWrap: "wrap" }}>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>{step === 'ask' ? 'Was this useful?' : 'Would you have noticed this yourself?'}</Typography>
      {step === 'ask' ? (<>
        <Button size="small" variant="outlined" onClick={() => answer('attention_useful_yes', 'noticed')}>Yes</Button>
        <Button size="small" variant="outlined" onClick={() => answer('attention_useful_no', 'done')}>No</Button>
      </>) : (<>
        <Button size="small" variant="outlined" onClick={() => answer('would_have_noticed_yes', 'done')}>Yes</Button>
        <Button size="small" variant="outlined" onClick={() => answer('would_have_noticed_no', 'done')}>Probably not</Button>
      </>)}
    </Box>
  );
}

function AttentionItem({ item }) {
  const [open, setOpen] = useState(false);
  const top = item.events?.[0] || {};
  return (
    <Box sx={{ py: 1.25 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        {top.significance === 'high'
          ? <ErrorOutlineOutlined sx={{ fontSize: 17, color: SIG_COLOR.high }} />
          : <WarningAmber sx={{ fontSize: 17, color: SIG_COLOR.medium }} />}
        <Typography sx={{ fontWeight: "bold" }}>{item.symbol}</Typography>
        {item.sector && <Typography variant="caption" sx={{ color: "text.disabled" }}>{item.sector}</Typography>}
        <PriceDisplay value={item.price} />
        <PercentChange value={item.changePct} />
        <Box sx={{ flexGrow: 1 }} />
        <Button size="small" endIcon={open ? <ExpandLess /> : <ExpandMore />} aria-expanded={open}
          onClick={() => { if (!open) { track('attention_item_opened', { symbol: item.symbol }); track('why_clicked', { symbol: item.symbol, page: 'today' }); } setOpen(o => !o); }} sx={{ textTransform: 'none' }}>Why?</Button>
      </Box>
      <Box sx={{ pl: 3.5 }}>
        {(item.events || []).map(e => (
          <Box key={e.changeType} sx={{ display: "flex", gap: 0.75, alignItems: "flex-start", mt: 0.5 }}>
            <Chip label={CHANGE_TYPE_LABEL[e.changeType] || e.changeType} size="small"
              sx={{ fontSize: '0.6rem', height: 16, bgcolor: 'action.hover', color: SIG_COLOR[e.significance] }} />
            <Typography variant="caption" sx={{ color: e.significance === 'low' ? 'text.disabled' : 'text.secondary' }}>
              {e.detail}
            </Typography>
          </Box>
        ))}
        <Collapse in={open} unmountOnExit>
          <Box sx={{ mt: 1.25 }}>
            <Typography variant="body2" sx={{ mb: 0.75 }}>{item.summary}</Typography>
            {(item.signals || []).map((sg, i) => (
              <Box key={i} sx={{ mb: 0.5 }}>
                <Chip size="small" label={sg.label} color={SIGNAL_COLOR[sg.type]} variant="outlined" sx={{ mr: 1 }} />
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{sg.detail}</Typography>
              </Box>
            ))}
            <UsefulnessPrompt symbol={item.symbol} />
          </Box>
        </Collapse>
        <Typography variant="caption" sx={{ color: "text.disabled", display: "block", mt: 0.5 }}>
          Close of {item.asOf} vs {item.previousAsOf} · {item.source}
        </Typography>
      </Box>
    </Box>
  );
}

function AttentionSection({ data }) {
  const attention = data.needAttention || [];
  const unchanged = data.unchanged || [];
  const pending = data.pending || [];
  return (
    <Box sx={{ mb: 3 }}>
      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        <Grid size={{ xs: 6, sm: 3 }}><MetricCard label="Tracked" value={data.watchlistCount} /></Grid>
        <Grid size={{ xs: 6, sm: 3 }}><MetricCard label="Needs review" value={data.comparisonUnavailable ? '—' : attention.length} color={attention.length ? 'warning.main' : 'text.primary'} /></Grid>
        <Grid size={{ xs: 6, sm: 3 }}><MetricCard label="No material change" value={data.comparisonUnavailable ? '—' : unchanged.length} detail="Monitored daily signals" /></Grid>
        <Grid size={{ xs: 6, sm: 3 }}><MetricCard label="Incomplete coverage" value={pending.length} /></Grid>
      </Grid>
      {data.freshness?.stale && <Alert severity="warning" sx={{ mb: 1.5 }}>{data.freshness.reason}</Alert>}
      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }}>
        <Typography variant="h6" component="h2">{attention.length ? 'Needs your attention' : 'Your watchlist review'}</Typography>
        {!attention.length && <Typography variant="body2" sx={{ color: "text.secondary", my: 1 }}>
          {data.comparisonUnavailable ? 'Market comparison is unavailable. No conclusions can be drawn yet.' : pending.length || data.freshness?.stale ? 'No material events reported in the available data. Some information is missing or delayed.' : 'No material change across the monitored daily signals.'}
        </Typography>}
        {attention.map((it, i) => <React.Fragment key={it.symbol}>{i > 0 && <Divider />}<AttentionItem item={it} /></React.Fragment>)}
        {!!unchanged.length && <Box sx={{ mt: 2 }}><Typography variant="body2" sx={{ fontWeight: 600 }}>No material change for {unchanged.length} stocks</Typography><Typography variant="caption" sx={{ color: "text.secondary" }}>{unchanged.join(' · ')}</Typography></Box>}
        {!!pending.length && <Box sx={{ mt: 2 }}><Typography variant="body2" sx={{ fontWeight: 600 }}>Incomplete comparison coverage</Typography>{(data.coverage || []).filter(c => pending.includes(c.symbol)).map(c => <Typography key={c.symbol} variant="caption" sx={{ color: "text.secondary", display: "block" }}>{c.symbol} · {c.reason || "Unavailable"}{c.asOf ? ` · close ${c.asOf}` : ""}</Typography>)}</Box>}
        {data.snapshot && <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 2 }}>Snapshot generated {new Date(data.snapshot.generatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST · per-stock close dates appear with evidence.</Typography>}
      </Paper>
    </Box>
  );
}

function EmptyWatchlist() {
  const navigate = useNavigate();
  return (
    <Card sx={{ mb: 2.5 }}>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: "bold" }} gutterBottom>Add the stocks you follow</Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
          Review reported material changes in your stocks alongside the available evidence. Start with a few you already own or track.
        </Typography>
        <Button variant="contained" onClick={() => navigate('/my-stocks')}>Add stocks</Button>
      </CardContent>
    </Card>
  );
}

// ── Research candidates ─────────────────────────────────────────────────────

function ResearchSection({ research }) {
  const navigate = useNavigate();
  if (!research?.length) return null;
  return (
    <Card sx={{ mb: 2.5 }}>
      <CardContent>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
          <LightbulbOutlined sx={{ color: 'primary.main', fontSize: '1.1rem' }} />
          <SectionLabel>{research.length} research candidates outside your list</SectionLabel>
        </Box>
        {research.map((r, i) => (
          <Box key={r.symbol} sx={{ py: 0.75 }}>
            {i > 0 && <Divider sx={{ mb: 0.75 }} />}
            <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
              <Typography sx={{ fontWeight: "bold" }}>{r.symbol}</Typography>
              <Chip label={`Research priority ${r.score}`} size="small" variant="outlined" sx={{ fontSize: '0.65rem' }} />
            </Box>
            {(r.reasons || []).map((reason, j) => (
              <Typography key={j} variant="caption" sx={{ color: "text.secondary", display: "block" }}>{reason}</Typography>
            ))}
          </Box>
        ))}
        <Typography variant="caption" sx={{ color: "text.disabled", display: "block", mt: 1 }}>
          Worth a few minutes of research — not a buy or sell signal.
        </Typography>
        <Button size="small" endIcon={<ArrowForward />} onClick={() => navigate('/opportunities')}
          sx={{ textTransform: 'none', mt: 0.5 }}>See all research priorities</Button>
      </CardContent>
    </Card>
  );
}

// ── Morning Brief card ──────────────────────────────────────────────────────

function MorningBriefCard({ brief, loading, onRetry }) {
  const navigate = useNavigate();

  if (loading) return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Skeleton height={28} width="60%" sx={{ mb: 1 }} />
        <Skeleton height={22} sx={{ mb: 0.5 }} />
        <Skeleton height={22} width="80%" sx={{ mb: 0.5 }} />
        <Skeleton height={22} width="70%" />
      </CardContent>
    </Card>
  );

  if (!brief) return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
          <WbSunny sx={{ color: 'warning.main', fontSize: '1.1rem' }} />
          <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>Morning Brief</Typography>
        </Box>
        <Alert severity="warning" sx={{ py: 0.5, mb: 1.5, fontSize: '0.78rem' }}>
          Could not reach backend. Make sure the server is running on port 5000 (<code>npm run dev</code>) then click Retry.
        </Alert>
        {onRetry && (
          <Button size="small" startIcon={<Refresh />} onClick={onRetry} variant="outlined" sx={{ textTransform: 'none', fontSize: '0.78rem' }}>
            Retry
          </Button>
        )}
      </CardContent>
    </Card>
  );

  const { breadth, sectorLeaders = [], sectorLaggers = [], noSetup, dataSource, marketDataSource } = brief;

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 1.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <WbSunny sx={{ color: 'warning.main', fontSize: '1.1rem' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>Sectors</Typography>
          </Box>
          <Tooltip title={marketDataSource ?? 'Live data'}>
            <Chip
              label={dataSource === 'demo' ? 'DEMO' : 'LIVE'}
              size="small"
              sx={{
                fontSize: '0.65rem',
                bgcolor: dataSource === 'demo' ? 'rgba(255,180,0,0.15)' : 'rgba(76,175,80,0.15)',
                color: dataSource === 'demo' ? 'warning.light' : 'success.light',
              }}
            />
          </Tooltip>
        </Box>

        {breadth && (
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 1.5 }}>
            {breadth.advancing}↑ {breadth.declining}↓ of {breadth.total} sectors
          </Typography>
        )}

        {/* Sector Leaders */}
        {sectorLeaders.length > 0 && (
          <Box sx={{ mb: 1 }}>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 0.5 }}>
              Sector Leaders
            </Typography>
            <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
              {sectorLeaders.map(s => (
                <Chip
                  key={s.sector}
                  label={`${s.sector} +${s.changePct?.toFixed(1)}%`}
                  size="small"
                  sx={{ bgcolor: 'rgba(76,175,80,0.15)', color: 'success.light', fontSize: '0.7rem' }}
                />
              ))}
            </Box>
          </Box>
        )}

        {/* Sector Laggers */}
        {sectorLaggers.length > 0 && (
          <Box>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 0.5 }}>
              Weakness
            </Typography>
            <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
              {sectorLaggers.map(s => (
                <Chip
                  key={s.sector}
                  label={`${s.sector} ${s.changePct?.toFixed(1)}%`}
                  size="small"
                  sx={{ bgcolor: 'rgba(244,67,54,0.15)', color: 'error.light', fontSize: '0.7rem' }}
                />
              ))}
            </Box>
          </Box>
        )}

        {noSetup && (
          <Alert severity="info" sx={{ mt: 1.5, py: 0.5, fontSize: '0.78rem' }}>
            No strong setups today — consider waiting.
          </Alert>
        )}
      </CardContent>
      <Box sx={{ px: 2, pb: 1.5 }}>
        <Button size="small" endIcon={<ArrowForward />} onClick={() => navigate('/scanner')} sx={{ textTransform: 'none', fontSize: '0.78rem' }}>
          Run Scanner
        </Button>
      </Box>
    </Card>
  );
}

// ── Top Opportunities card ──────────────────────────────────────────────────

function OpportunitiesCard({ brief, loading }) {
  const navigate = useNavigate();

  if (loading) return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Skeleton height={28} width="60%" sx={{ mb: 1 }} />
        {[1, 2, 3].map(i => <Skeleton key={i} height={36} sx={{ mb: 0.5 }} />)}
      </CardContent>
    </Card>
  );

  const topOpps = brief?.topOpportunities ?? [];
  const noSetup = brief?.noSetup;

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
          <LightbulbOutlined sx={{ color: 'primary.main', fontSize: '1.1rem' }} />
          <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>Top Setups</Typography>
          {!brief && <Chip label="COMING SOON" size="small" sx={{ fontSize: '0.65rem', opacity: 0.6 }} />}
        </Box>

        {!brief ? (
          <Alert severity="info" sx={{ py: 0.5, mb: 1, fontSize: '0.78rem' }}>
            Opportunity Ranking (Mission 2) will score stocks across Momentum, Volume, Relative Strength and Sector — every point explainable.
          </Alert>
        ) : noSetup || topOpps.length === 0 ? (
          <Alert severity="info" sx={{ py: 0.5, fontSize: '0.78rem' }}>
            No high-conviction setups today. Recommendation: WAIT / MONITOR.
          </Alert>
        ) : (
          topOpps.map((o, i) => (
            <Box key={o.symbol} sx={{ mb: i < topOpps.length - 1 ? 1 : 0 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: "bold" }}>{o.symbol}</Typography>
                  <Typography variant="caption" sx={{ color: "text.secondary" }}>
                    {o.templates.join(' · ')}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", gap: 0.5, alignItems: "center", flexShrink: 0, ml: 1 }}>
                  {o.rsi != null && (
                    <Chip label={`RSI ${o.rsi.toFixed(0)}`} size="small"
                      sx={{ fontSize: '0.65rem', bgcolor: 'rgba(255,255,255,0.08)' }} />
                  )}
                  {o.volumeVsAvg != null && (
                    <Chip label={`Vol ${o.volumeVsAvg.toFixed(1)}×`} size="small"
                      sx={{ fontSize: '0.65rem', bgcolor: 'rgba(255,255,255,0.08)' }} />
                  )}
                </Box>
              </Box>
              {i < topOpps.length - 1 && <Divider sx={{ mt: 1 }} />}
            </Box>
          ))
        )}
      </CardContent>
      <Box sx={{ px: 2, pb: 1.5 }}>
        <Button size="small" endIcon={<ArrowForward />} onClick={() => navigate('/scanner')} sx={{ textTransform: 'none', fontSize: '0.78rem' }}>
          Full Scanner
        </Button>
      </Box>
    </Card>
  );
}

// ── Scan Summary card ───────────────────────────────────────────────────────

function ScanSummaryCard({ brief, loading }) {
  const navigate = useNavigate();

  if (loading) return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Skeleton height={28} width="60%" sx={{ mb: 1 }} />
        {[1, 2, 3].map(i => <Skeleton key={i} height={28} sx={{ mb: 0.5 }} />)}
      </CardContent>
    </Card>
  );

  const scanSummary = (brief?.scanSummary ?? []).filter(s => s.count > 0);

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <CardContent sx={{ flexGrow: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
          <Search sx={{ color: 'primary.main', fontSize: '1.1rem' }} />
          <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>Scan Summary</Typography>
        </Box>

        {!brief || scanSummary.length === 0 ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>No scanner results yet. Run the scanner or start watch mode.</Typography>
        ) : (
          scanSummary.map((s, i) => (
            <Box key={s.templateId} sx={{ mb: i < scanSummary.length - 1 ? 0.75 : 0 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Typography variant="body2">{s.templateName}</Typography>
                <Box sx={{ display: "flex", gap: 0.75, alignItems: "center" }}>
                  <Chip
                    label={`${s.count} match${s.count !== 1 ? 'es' : ''}`}
                    size="small"
                    color={s.count > 0 ? 'primary' : 'default'}
                    sx={{ fontSize: '0.68rem' }}
                  />
                </Box>
              </Box>
              {s.topSymbols?.length > 0 && (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {s.topSymbols.join(', ')}
                </Typography>
              )}
              {i < scanSummary.length - 1 && <Divider sx={{ mt: 0.75 }} />}
            </Box>
          ))
        )}
      </CardContent>
      <Box sx={{ px: 2, pb: 1.5 }}>
        <Button size="small" endIcon={<ArrowForward />} onClick={() => navigate('/scanner')} sx={{ textTransform: 'none', fontSize: '0.78rem' }}>
          Open Scanner
        </Button>
      </Box>
    </Card>
  );
}

// ── What Changed card ───────────────────────────────────────────────────────

const OLD_SIG_COLOR = {
  high:   '#ef5350',
  medium: '#ffa726',
  low:    'text.secondary',
};

const SIG_ICON = {
  high:   <ErrorOutlineOutlined sx={{ fontSize: 15, color: '#ef5350' }} />,
  medium: <WarningAmber sx={{ fontSize: 15, color: '#ffa726' }} />,
  low:    <InfoOutlined sx={{ fontSize: 15, color: '#757575' }} />,
};

const OLD_CHANGE_TYPE_LABEL = {
  rsi_zone:    'RSI',
  volume_band: 'Volume',
  trend_bias:  'Trend',
  macd_flip:   'MACD',
  vwap_cross:  'VWAP',
};

function WhatChangedCard() {
  const scope = usePrivateScope();
  const [writeError, setWriteError] = useState(null);
  const query = usePrivateQuery('changes', {}, async ({ signal }) =>
    (await apiService.get('/changes', {}, { signal, timeout: 20000 })).data.data);
  const data = query.data ?? null;
  const loading = query.isFetching;
  const error = writeError || (query.error && (query.error.response?.data?.message || 'Failed to load changes'));
  const load = () => { setWriteError(null); void query.refetch(); };
  const newSession = async () => {
    try {
      setWriteError(null);
      await apiService.post('/changes/snapshot');
      await invalidatePrivateFeatures(scope, ['changes', 'morning-brief']);
    } catch (err) {
      setWriteError('Could not reset snapshot: ' + (err.response?.data?.message || err.message));
    }
  };

  const changes = (data?.changes ?? []).slice(0, 5);

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <ChangeHistory sx={{ color: 'primary.main', fontSize: '1.1rem' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>What Changed</Typography>
            {data?.dataSource && (
              <Chip
                label={data.dataSource === 'demo' ? '⚡ DEMO' : '● LIVE'}
                size="small"
                sx={{
                  fontSize: '0.62rem',
                  bgcolor: data.dataSource === 'demo' ? 'rgba(255,180,0,0.15)' : 'rgba(76,175,80,0.15)',
                  color:   data.dataSource === 'demo' ? 'warning.light' : 'success.light',
                }}
              />
            )}
          </Box>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Tooltip title="New session — reset baseline to now">
              <Button
                size="small"
                startIcon={<FiberNewOutlined sx={{ fontSize: 14 }} />}
                onClick={newSession}
                sx={{ textTransform: 'none', fontSize: '0.72rem', py: 0.25 }}
                variant="outlined"
              >
                New Session
              </Button>
            </Tooltip>
            <Tooltip title="Refresh">
              <Button size="small" onClick={load} sx={{ minWidth: 32, p: 0.25 }}>
                <Refresh sx={{ fontSize: 15 }} />
              </Button>
            </Tooltip>
          </Box>
        </Box>

        {data?.snapshotAt && (
          <Typography variant="caption" sx={{ color: "text.disabled", display: 'block', mb: 1, fontSize: '0.65rem' }}>
            Comparing to snapshot taken {new Date(data.snapshotAt).toLocaleTimeString('en-IN')}
            {data.symbolCount ? ` · ${data.symbolCount} symbols tracked` : ''}
          </Typography>
        )}

        {loading && (
          <Box>
            {[1, 2, 3].map(i => <Skeleton key={i} variant="text" height={28} sx={{ mb: 0.5 }} animation="wave" />)}
          </Box>
        )}

        {!loading && error && (
          <Alert severity="error" action={<Button size="small" onClick={load}>Retry</Button>} sx={{ fontSize: '0.78rem' }}>
            {error}
          </Alert>
        )}

        {!loading && !error && changes.length === 0 && (
          <Alert severity="info" sx={{ py: 0.5, fontSize: '0.78rem' }}>
            No significant changes since last snapshot — market state is stable. Click "New Session" to reset the baseline.
          </Alert>
        )}

        {!loading && !error && changes.length > 0 && (
          <List dense disablePadding>
            {changes.map((c, i) => (
              <React.Fragment key={`${c.symbol}-${c.changeType}-${i}`}>
                <ListItem disablePadding sx={{ py: 0.4, alignItems: 'flex-start' }}>
                  <ListItemIcon sx={{ minWidth: 22, mt: 0.3 }}>
                    {SIG_ICON[c.significance] || SIG_ICON.low}
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                        <Typography
                          variant="caption"
                          sx={{ fontWeight: "bold", color: OLD_SIG_COLOR[c.significance] || 'text.primary', fontSize: '0.78rem' }}
                        >
                          {c.symbol}
                        </Typography>
                        <Chip
                          label={OLD_CHANGE_TYPE_LABEL[c.changeType] || c.changeType}
                          size="small"
                          sx={{ fontSize: '0.6rem', height: 16, bgcolor: 'rgba(255,255,255,0.08)' }}
                        />
                        {c.sector && (
                          <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.65rem' }}>
                            {c.sector}
                          </Typography>
                        )}
                      </Box>
                    }
                    secondary={
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem', lineHeight: 1.4 }}>
                        {c.detail}
                      </Typography>
                    }
                  />
                </ListItem>
                {i < changes.length - 1 && <Divider sx={{ ml: 3.5, borderColor: 'rgba(255,255,255,0.05)' }} />}
              </React.Fragment>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
}

// ── Main page ───────────────────────────────────────────────────────────────

export default function IntelligenceHome({ verified = false,storageReady=false }) {
  return verified ? (storageReady?<ScopedToday />:<ScopedPage title="Today" />) : <IntelligenceView verified={false} />;
}

// Reuse the existing briefing within the original route, scoped to the active identity.
function ScopedToday(){
  const scope=usePrivateScope();
  const query=usePrivateQuery('research-observations',{},readScopedResearch);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(null);
  async function trackStock(symbol){
    if(busy||query.isError)return;
    setBusy(true);setError(null);
    try{
      const next=await writeAccountWatchlist(scope,'add',{symbol});
      await confirmPrivateWrite(scope,'watchlist',{},next,['today','research-observations']);
    }catch(err){
      setError(err.message==='saved_refresh_failed'?'Stock saved; refresh to confirm it.':'Could not track this stock. Refresh and retry.');
      await invalidatePrivateFeatures(scope,['watchlist','today','research-observations']);
    }finally{setBusy(false);}
  }
  return <Box>
    <Box sx={{display:'flex',justifyContent:'flex-end',mb:1}}>
      <Button variant="outlined" size="small" startIcon={<Refresh/>} disabled={query.isFetching||busy} onClick={()=>{setError(null);void query.refetch();}}>Refresh</Button>
    </Box>
    {(error||query.isError)&&<Alert severity="warning" sx={{mb:2}}>{error||'Could not load the saved research universe. Refresh to retry.'}</Alert>}
    {query.data&&!query.isError?<TodayBrief embedded holdings={query.data.holdings} watchlist={query.data.watchlist} market={query.data.market} receivedAt={query.dataUpdatedAt} disabled={busy||query.isFetching} onTrack={symbol=>void trackStock(symbol)}/>:<StatePanel kind={query.isError?'error':'loading'} title="Today" detail={query.isError?'Saved research is unavailable.':'Loading your personal briefing.'}/>}
    <AdvancedTools />
  </Box>;
}

function IntelligenceView({verified}) {
  const [showMore, setShowMore] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const todayQuery = usePrivateQuery('today', {}, async ({ signal, subject }) => {
    const response = await apiService.get('/today', { profile: subject }, { signal, timeout: 20000 });
    if (!signal.aborted) track('today_opened', { needAttention: response.data?.data?.needAttention?.length });
    return response.data?.data || null;
  });
  const briefQuery = usePrivateQuery('morning-brief', {}, async ({ signal }) =>
    (await apiService.get('/morning-brief', {}, { signal, timeout: 20000 })).data?.data || null, showMore&&!verified);
  const data = todayQuery.data ?? null;
  const loading = todayQuery.isFetching;
  const error = todayQuery.error && (todayQuery.error.response?.data?.message || 'Could not reach the backend. Make sure the server is running, then retry.');
  const brief = briefQuery.data ?? null;
  const briefLoading = briefQuery.isFetching;
  const load = () => { setReviewed(false); void todayQuery.refetch(); };
  const loadBrief = () => { void briefQuery.refetch(); };

  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  const dateStr = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

  return (
    <Box>
      <PageHeader title="Today" description={`Your daily watchlist briefing · ${dateStr} · ${timeStr} IST`}
        actions={<Button variant="outlined" size="small" startIcon={<Refresh />} onClick={load} disabled={loading}>Refresh</Button>} />

      {!verified&&<BrokerConnection compact />}
      {error && <Alert severity="warning" action={<Button size="small" onClick={load}>Retry</Button>} sx={{ mb: 2.5 }}>{error}</Alert>}

      {loading && !data && (
        <Box>
          <Skeleton height={56} sx={{ mb: 1 }} />
          <Skeleton height={140} sx={{ mb: 1 }} />
          <Skeleton height={100} />
        </Box>
      )}

      {!loading && !data && !error && <StatePanel title="No briefing available" detail="Try refreshing when market data is available." />}
      {data && !error && (
        <>
          {data.watchlistCount === 0 ? <EmptyWatchlist /> : <AttentionSection data={data} />}
          {data.marketAvailable === false && <Alert severity="info" sx={{ mb: 2 }}>Market overview is temporarily unavailable. Your watchlist results remain available.</Alert>}
          {!verified&&<MarketStrip market={data.market} />}
          {!verified&&<ResearchSection research={data.research} />}
          {!verified&&data.watchlistCount > 0 && <Button variant="outlined" disabled={reviewed || loading} onClick={() => { track('today_reviewed', { tracked: data.watchlistCount, evaluated: data.watchlistCount - (data.pending?.length || 0), complete: data.complete === true }); setReviewed(true); }} sx={{ mb: 2 }}>{reviewed ? 'Reviewed' : 'Mark briefing reviewed'}</Button>}
        </>
      )}

      {!verified&&<Box sx={{ mb: 2.5 }}>
        <Button size="small" onClick={() => setShowMore(v => !v)} sx={{ textTransform: 'none' }}
          endIcon={showMore ? <ExpandLess /> : <ExpandMore />}>
          More market detail (sectors, setups, scans, what changed)
        </Button>
        <Collapse in={showMore} unmountOnExit>
          <Grid container spacing={2.5} sx={{ mt: 0 }}>
            <Grid size={{ xs: 12, md: 4 }}><MorningBriefCard brief={brief} loading={briefLoading} onRetry={loadBrief} /></Grid>
            <Grid size={{ xs: 12, md: 4 }}><OpportunitiesCard brief={brief} loading={briefLoading} /></Grid>
            <Grid size={{ xs: 12, md: 4 }}><ScanSummaryCard brief={brief} loading={briefLoading} /></Grid>
            <Grid size={{ xs: 12 }}><WhatChangedCard /></Grid>
          </Grid>
        </Collapse>
      </Box>}

      <AdvancedTools />
    </Box>
  );
}

function AdvancedTools(){
  const navigate=useNavigate();
  const [showTools,setShowTools]=useState(false);
  return <Box sx={{mt:2}}>
      <Button size="small" onClick={() => setShowTools(v => !v)} aria-expanded={showTools} endIcon={showTools ? <ExpandLess /> : <ExpandMore />}>Advanced tools</Button>
      <Collapse in={showTools} unmountOnExit><Grid container spacing={1.5} sx={{ mt: .5 }}>
        {[
          { label: 'Scanner',        desc: 'Template-based scans',      icon: <Search fontSize="small" />,              path: '/scanner' },
          { label: 'Order Radar',    desc: 'Buyer/seller imbalance',    icon: <RadarIcon fontSize="small" />,           path: '/radar' },
          { label: 'Sector Heatmap', desc: 'Sector performance grid',   icon: <GridView fontSize="small" />,            path: '/heatmap' },
          { label: 'Strategies',     desc: 'Builder + paper trading',   icon: <TrendingUp fontSize="small" />,          path: '/strategies' },
          { label: 'Backtest',       desc: 'Strategy simulation',       icon: <TrendingFlat fontSize="small" />,        path: '/backtest' },
          { label: 'Alerts',         desc: 'Price & indicator watches', icon: <NotificationsActive fontSize="small" />, path: '/alerts' },
        ].map(item => (
          <Grid size={{ xs: 6, sm: 4, md: 2 }} key={item.label}>
            <Paper component="button" type="button" variant="outlined" onClick={() => navigate(item.path)}
              sx={{ p: 1.5, width: '100%', cursor: 'pointer', textAlign: 'center', '&:hover': { bgcolor: 'action.hover' }, transition: 'background 0.15s' }}>
              <Box sx={{ color: 'primary.main', mb: 0.5 }}>{item.icon}</Box>
              <Typography variant="caption" sx={{ fontWeight: "bold", display: "block" }}>{item.label}</Typography>
              <Typography variant="caption" sx={{ color: "text.secondary", fontSize: '0.65rem' }}>{item.desc}</Typography>
            </Paper>
          </Grid>
        ))}
      </Grid></Collapse>
  </Box>;
}
