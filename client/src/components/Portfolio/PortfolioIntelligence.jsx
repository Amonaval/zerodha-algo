import HoldingsExchange from './HoldingsExchange';
import { useMemo, useState } from 'react';
import {
  Box, Paper, Typography, Grid, Card, CardContent, Chip,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Collapse, IconButton, LinearProgress, Alert,
  CircularProgress, Button, Pagination
} from '@mui/material';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUp from '@mui/icons-material/KeyboardArrowUp';
import Refresh from '@mui/icons-material/Refresh';
import Warning from '@mui/icons-material/Warning';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Visibility from '@mui/icons-material/Visibility';
import AccountBalance from '@mui/icons-material/AccountBalance';
import Hub from '@mui/icons-material/Hub';
import {analyzePortfolio,instrumentKey} from '../../account/portfolioCostMath';
import {useInvestmentResearch} from '../../services/useInvestmentResearch';
import {Link} from 'react-router';
import { PageHeader, MetricCard, PriceDisplay, PercentChange, StockIdentity } from '../../design-system/components';
import HoldingsEditor from './HoldingsEditor';
import VirtualPortfolios from './VirtualPortfolios';
import PortfolioSummary from '../../account/PortfolioSummary.jsx';
import BrokerValue from '../../account/BrokerValue';
import { usePrivateScope } from '../../services/PrivateQueryProvider';

const HEALTH_CONFIG = {
  URGENT: { color: 'error',   label: 'URGENT', icon: <Warning sx={{ fontSize: 14 }} />,       chip: 'error'   },
  WATCH:  { color: 'warning', label: 'WATCH',  icon: <Visibility sx={{ fontSize: 14 }} />,    chip: 'warning' },
  REVIEW: { color: 'info',    label: 'REVIEW', icon: <Hub sx={{ fontSize: 14 }} />,            chip: 'info'    },
  HOLD:   { color: 'success', label: 'HOLD',   icon: <CheckCircle sx={{ fontSize: 14 }} />,   chip: 'success' },
};

const ALLOC_RISK_COLOR = { HIGH: 'error.main', MEDIUM: 'warning.main', LOW: 'success.main' };
const CORR_RISK_COLOR  = { HIGH: '#f44336', MODERATE: '#ff9800' };

function SummaryCard({ label, value, color }) { return <MetricCard label={label} value={value} color={`${color}.main`} />; }

function HoldingRow({ h }) {
  const [open, setOpen] = useState(false);
  const cfg = HEALTH_CONFIG[h.health] || HEALTH_CONFIG.REVIEW;

  return (
    <>
      <TableRow hover onClick={() => setOpen(o => !o)} sx={{ cursor: 'pointer', borderLeft: `3px solid`, borderColor: `${cfg.color}.main` }}>
        <TableCell sx={{ width: 32, p: 0.5 }}>
          <IconButton size="small" aria-label={`Details for ${h.symbol}`} aria-expanded={open} onClick={e => { e.stopPropagation(); setOpen(o => !o); }}>{open ? <KeyboardArrowUp /> : <KeyboardArrowDown />}</IconButton>
        </TableCell>
        <TableCell>
          <StockIdentity symbol={h.exchange==='BSE'?'BSE:'+h.symbol:h.symbol} sector={h.sector} />
          <Typography variant="caption" color="text.secondary">{h.source==='broker'?'Zerodha':h.source==='combined'?'Manual + Zerodha':h.source==='csv'?'CSV':'Manual'}</Typography>
        </TableCell>
        <TableCell align="right">{h.qty}{h.settlementPending>0&&<Typography variant="caption" display="block">{h.settlementPending} awaiting settlement</Typography>}</TableCell>
        <TableCell align="right"><PriceDisplay value={h.entryPrice} />{h.source==='combined'&&<Typography variant="caption" display="block">Weighted average</Typography>}</TableCell>
        <TableCell align="right"><PriceDisplay value={h.currentPrice} />{h.currentPrice===null&&Number.isFinite(h.reportedLastPrice)&&<Typography variant="caption" display="block">Zerodha last price (undated): <PriceDisplay value={h.reportedLastPrice}/></Typography>}</TableCell>
        <TableCell align="right">
          <Box><PercentChange value={h.pnlPct} /></Box>
          <Typography variant="caption" color="textSecondary">
            <PriceDisplay value={h.pnlAbs} />
          </Typography>
        </TableCell>
        <TableCell>
          <Chip
            icon={cfg.icon}
            label={cfg.label}
            size="small"
            color={cfg.chip}
            variant={h.health === 'HOLD' ? 'outlined' : 'filled'}
          />
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell colSpan={7} sx={{ py: 0, border: open ? undefined : 'none' }}>
          <Collapse in={open} timeout="auto" unmountOnExit>
            <Box sx={{ py: 1.5, px: 2 }}>
              <Typography variant="body2" sx={{ color: `${cfg.color}.main`, fontWeight: "bold", mb: 1 }}>
                {h.healthReason}
              </Typography>
              <Grid container spacing={1}>
                {h.signals?.length > 0 && (
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="caption" color="textSecondary" sx={{ fontWeight: "bold" }}>Positive signals</Typography>
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.5 }}>
                      {h.signals.map((s, i) => (
                        <Chip key={i} label={s} size="small" color="success" variant="outlined" sx={{ fontSize: '0.7rem' }} />
                      ))}
                    </Box>
                  </Grid>
                )}
                {h.riskFlags?.length > 0 && (
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="caption" color="textSecondary" sx={{ fontWeight: "bold" }}>Risk flags</Typography>
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.5 }}>
                      {h.riskFlags.map((r, i) => (
                        <Chip key={i} label={r} size="small" color="error" variant="outlined" sx={{ fontSize: '0.7rem' }} />
                      ))}
                    </Box>
                  </Grid>
                )}
              </Grid>
              {h.marketState && (
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1.5 }}>
                  {Object.entries(h.marketState).filter(([k]) => k !== 'symbol' && k !== 'price').map(([k, v]) => (
                    <Chip key={k} label={`${k}: ${v}`} size="small" variant="outlined" sx={{ fontSize: '0.65rem', height: 20 }} />
                  ))}
                </Box>
              )}
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
}

export default function PortfolioIntelligence() {
  const scope=usePrivateScope();
  const {query,data,ownership,snapshot,brokerError,brokerPending,brokerConfirmed,market:combinedMarket,reviewRequired,refreshBroker,brokerRefreshing,brokerValuation}=useInvestmentResearch(scope);
  const [view,setView]=useState('combined');
  const [,setReviewVersion]=useState(0);
  const [pairPage,setPairPage]=useState(1);
  const loading = query.isFetching;
  const error = query.error && (query.error.response?.data?.message || query.error.message || 'Server error');
  const load = () => { void query.refetch(); };

  const selected=ownership?.[view];
  const complete=ownership?.complete[view]===true&&(view==='manual'||brokerConfirmed);
  const market=view==='manual'?data?.market:combinedMarket;
  const analysis=useMemo(()=>selected?.length?analyzePortfolio(selected,market):null,[selected,market]);
  const summary=analysis?.summary;
  const brokerMarks=new Map();
  for(const row of snapshot?.rows??[]){
    const key=instrumentKey(row);
    if(key&&(!row.reviewReason||row.pendingEligible))brokerMarks.set(key,row);
  }
  const holdings=analysis?.holdings.map((row,index)=>{
    const position=selected[index],reported=brokerMarks.get(instrumentKey(position));
    return {...row,source:position.source,settlementPending:position.settlementPending,reportedLastPrice:position.source!=='manual'&&position.source!=='csv'&&
      reported?.isin===position.isin?reported?.lastPrice:null};
  })??[];
  const sectors=complete?analysis?.sectors??[]:[];
  const correlations=complete?analysis?.correlations??[]:[];
  const pages=Math.ceil(correlations.length/5);
  const page=Math.min(pairPage,pages);
  const unresolved=ownership?.unresolved.filter(item=>view==='combined'||(view==='zerodha'&&item.scope==='broker'))??[];
  function decide(key,decision){
    if(!snapshot||scope.revoked||scope.brokerStocks!==snapshot||snapshot.expiresAt<=Date.now())return;
    snapshot.decisions={...snapshot.decisions,[key]:decision};
    setReviewVersion(value=>value+1);
  }

  return (
    <Box>
      <PageHeader title="Portfolio intelligence" description="Your investments, performance and allocation." actions={<Button variant="outlined" size="small" startIcon={<Refresh />} onClick={load} disabled={loading}>Refresh</Button>} />
      <Box sx={{display:'flex',gap:1,flexWrap:'wrap',mb:2}} role="group" aria-label="Investment source">
        {Object.entries({combined:'Combined Portfolio',zerodha:'Zerodha',manual:'Manual'}).map(([id,label])=>
          <Button key={id} variant={view===id?'contained':'outlined'} aria-pressed={view===id} onClick={()=>{setView(id);setPairPage(1);}}>{label}</Button>)}
      </Box>
      {view!=='manual'&&brokerPending&&<Alert severity="info" sx={{mb:2}}>Checking the reviewed Zerodha connection. Combined totals are withheld until confirmed.</Alert>}
      {view!=='manual'&&brokerError&&<Alert severity="warning" sx={{mb:2}}>Broker refresh or connection review is incomplete. Combined totals are withheld. Saved records are unchanged.</Alert>}
      {view!=='manual'&&reviewRequired&&<Alert severity="info" sx={{mb:2}} action={<Button component={Link} to="/settings">Review holdings</Button>}>Zerodha is connected. Review holdings once in this tab to include them in combined totals.</Alert>}
      {view==='zerodha'&&!snapshot&&!brokerPending&&!brokerError&&!reviewRequired&&<Alert severity="info" sx={{mb:2}} action={<Button component={Link} to="/settings">Settings</Button>}>Review Zerodha holdings in Settings to include them here.</Alert>}
      {snapshot&&view!=='manual'&&<Alert severity="info" sx={{mb:2}} action={<Button size="small" disabled={brokerRefreshing} onClick={()=>void refreshBroker()}>{brokerRefreshing?'Reading…':'Refresh holdings'}</Button>}>{snapshot.rows.length} Zerodha rows · reviewed {new Date(snapshot.receivedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST. Session-only.</Alert>}
      {data?.market?.synthetic&&<Alert severity="info" sx={{mb:2}}>{snapshot&&view!=='manual'?'Practice prices are excluded from this investment view.':'Synthetic closing prices for practice.'}</Alert>}
      {view==='combined'&&ownership?.overlaps.map(({row,existing,reviewKey,decision,crossExchange})=>
        <Alert key={reviewKey} severity={decision?'info':'warning'} sx={{mb:1}}>
          {row.exchange}:{row.symbol} — saved {existing.exchange??'NSE'} {existing.quantity} at ₹{existing.avgPrice}; Zerodha {row.quantity}{row.pendingEligible?` + ${row.t1Quantity} T1`:''} at ₹{row.averagePrice}. {crossExchange?'Different exchange listings: confirm whether these are the same shares.':'Confirm ownership before combining.'}
          <Box sx={{display:'flex',flexWrap:'wrap',gap:1,mt:1}}>
            <Button size="small" variant={decision==='same'?'contained':'outlined'} onClick={()=>decide(reviewKey,'same')}>Same shares — use Zerodha</Button>
            <Button size="small" variant={decision==='separate'?'contained':'outlined'} onClick={()=>decide(reviewKey,'separate')}>Separate investments</Button>
          </Box>
        </Alert>)}
      {unresolved.length>0&&<Alert severity="warning" sx={{mb:2}}>
        {unresolved.length} rows need review; complete totals unavailable.
        <Box component="details"><Typography component="summary" sx={{cursor:'pointer'}}>See affected holdings and reasons</Typography>{unresolved.map(({row,reason},index)=><Typography key={index} variant="body2">{row.exchange??'Unknown'}:{row.symbol??'Unknown'} · Qty {row.quantity??'—'} · Reported avg. cost ₹{row.averagePrice??'—'}{Number.isFinite(row.lastPrice)?` · Zerodha last price ₹${row.lastPrice} (undated)`:''} · {reason}</Typography>)}</Box>
      </Alert>}
      {ownership&&(view!=='zerodha'||snapshot)&&<Box sx={{mb:2}}><PortfolioSummary embedded holdings={selected} watchlist={data.watchlist} market={market} complete={complete} sourceLabel={view==='manual'?'Manual and CSV':view==='zerodha'?'Reviewed Zerodha':snapshot?'Combined':'Manual and CSV only'}/></Box>}
      {view!=='manual'&&brokerValuation?.value!==null&&brokerValuation&&<Paper variant="outlined" sx={{p:2,mb:2}}><BrokerValue valuation={brokerValuation}/></Paper>}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading && !data && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
          <CircularProgress />
        </Box>
      )}

      {summary && (
        <>
          {/* ── Research summary ── */}
          <Box component="details" sx={{mb:2}}><Typography component="summary" sx={{cursor:'pointer',fontWeight:600,mb:1}}>Research indicators</Typography>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 6, sm: 3, md: 1.5 }}>
              <SummaryCard label="URGENT" value={summary.URGENT} color="error"   icon={<Warning />} />
            </Grid>
            <Grid size={{ xs: 6, sm: 3, md: 1.5 }}>
              <SummaryCard label="WATCH"  value={summary.WATCH} color="warning" icon={<Visibility />} />
            </Grid>
            <Grid size={{ xs: 6, sm: 3, md: 1.5 }}>
              <SummaryCard label="REVIEW" value={summary.REVIEW} color="info"    icon={<Hub />} />
            </Grid>
            <Grid size={{ xs: 6, sm: 3, md: 1.5 }}>
              <SummaryCard label="HOLD"   value={summary.HOLD} color="success" icon={<CheckCircle />} />
            </Grid>
            {summary.topRisk && (
              <Grid size={{ xs: 12, md: 2 }}>
                <Card sx={{ height: '100%', border: '1px solid', borderColor: 'error.dark' }}>
                  <CardContent sx={{ pb: '12px !important' }}>
                    <Typography variant="caption" sx={{ color: "error.main", fontWeight: "bold" }}>Top Risk</Typography>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>{summary.topRisk}</Typography>
                  </CardContent>
                </Card>
              </Grid>
            )}
          </Grid></Box>

          {summary.pricedHoldings!==undefined&&<Typography variant="body2" color="text.secondary" sx={{mb:1}}>{summary.pricedHoldings}/{summary.totalHoldings} holdings at dated closes · {summary.valuationSession||'No closing session'}</Typography>}
          {/* ── Holdings table ── */}
          {holdings.length > 0 ? (
            <Paper sx={{ mb: 3 }}>
              <Typography component="h2" sx={{fontSize:20,fontWeight:700,p:2,pb:1}}>Holdings · {holdings.length}</Typography>
              <TableContainer sx={{ overflowX: "auto", "& table": { minWidth: 640 } }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ width: 32 }} />
                      <TableCell>Symbol</TableCell>
                      <TableCell align="right">Qty</TableCell>
                      <TableCell align="right">Entry ₹</TableCell>
                      <TableCell align="right">Current ₹</TableCell>
                      <TableCell align="right">P&L</TableCell>
                      <TableCell>Research status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {[...holdings]
                      .sort((a, b) => {
                        const order = { URGENT: 0, WATCH: 1, REVIEW: 2, HOLD: 3 };
                        return (order[a.health] ?? 4) - (order[b.health] ?? 4);
                      })
                      .map(h => <HoldingRow key={instrumentKey(h)} h={h} />)
                    }
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          ) : (
            <Paper sx={{ p: 4, mb: 3, textAlign: 'center' }}>
              <AccountBalance sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
              <Typography color="textSecondary">No holdings yet — add the stocks you own above.</Typography>
            </Paper>
          )}

          {/* ── Sector concentration ── */}
          {sectors.length > 0 && (
            <Paper sx={{ p: 2, mb: 3 }}>
              <Typography variant="h6" gutterBottom>Sector Concentration</Typography>
              {sectors.map(s => (
                <Box key={s.sector} sx={{ mb: 1.5 }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.5 }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: "bold" }}>{s.sector}</Typography>
                      <Typography variant="caption" color="textSecondary">{s.symbols.join(', ')}</Typography>
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Typography variant="body2" sx={{ color: ALLOC_RISK_COLOR[s.allocRisk], fontWeight: "bold" }}>
                        {s.allocation}%
                      </Typography>
                      <Chip label={s.allocRisk} size="small" color={s.allocRisk === 'HIGH' ? 'error' : s.allocRisk === 'MEDIUM' ? 'warning' : 'success'} variant="outlined" sx={{ fontSize: '0.65rem', height: 18 }} />
                    </Box>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(100, s.allocation)}
                    sx={{
                      height: 8, borderRadius: 4,
                      '& .MuiLinearProgress-bar': {
                        bgcolor: s.allocRisk === 'HIGH' ? 'error.main' : s.allocRisk === 'MEDIUM' ? 'warning.main' : 'success.main',
                      }
                    }}
                  />
                </Box>
              ))}
              <Typography variant="caption" color="textSecondary" sx={{ mt: 1, display: 'block' }}>
                HIGH ≥ 40% · MEDIUM 25–40% · LOW &lt; 25% of portfolio value
              </Typography>
            </Paper>
          )}

          {/* ── Correlations ── */}
          {complete&&holdings.length>1&&correlations.length===0&&<Alert severity="info" sx={{mb:2}}>No material correlation confirmed from sufficient comparable dated history; this does not establish diversification.</Alert>}
          {correlations.length > 0 && (
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>Correlated Holdings</Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
                Correlation uses matching dated comparable returns; it describes historical co-movement, not a shared cause.
              </Typography>
              <TableContainer sx={{ overflowX: "auto", "& table": { minWidth: 640 } }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Pair</TableCell>
                      <TableCell align="right">Correlation (r)</TableCell>
                      <TableCell>Risk</TableCell>
                      <TableCell>Note</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {correlations.slice((page-1)*5,page*5).map((c, i) => (
                      <TableRow key={i} hover>
                        <TableCell><strong>{c.symbolA}</strong> ↔ <strong>{c.symbolB}</strong></TableCell>
                        <TableCell align="right">
                          <Typography sx={{ fontWeight: "bold", color: CORR_RISK_COLOR[c.risk] }}>
                            {c.r > 0 ? '+' : ''}{c.r} ({c.samples} pairs)
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip label={c.risk} size="small" color={c.risk === 'HIGH' ? 'error' : 'warning'} variant="outlined" sx={{ fontSize: '0.65rem', height: 18 }} />
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" color="textSecondary">{c.note}</Typography>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              {pages>1&&<Pagination aria-label="Correlation pages" size="small" sx={{mt:1}} count={pages} page={page} siblingCount={0} onChange={(_,next)=>setPairPage(next)}/>}
            </Paper>
          )}
        </>
      )}
      <Box component="details" open={view==='manual'?true:undefined} sx={{my:2}}><Typography component="summary" variant="h6" sx={{cursor:'pointer'}}>Manage saved manual and CSV holdings</Typography>
        <HoldingsEditor/><HoldingsExchange holdings={data?.holdings}/>
      </Box>
      <VirtualPortfolios/>
    </Box>
  );
}
