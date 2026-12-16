import ServerTools from '../Access/ServerTools';
import { useEffect, useState } from 'react';
import { PageHeader } from '../../design-system/components';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  LinearProgress,
  Slider,
  Button,
  Card,
  CardContent,
  Tooltip, Alert, TextField, Stack
} from '@mui/material';
import TrendingUp from '@mui/icons-material/TrendingUp';
import RadarIcon from '@mui/icons-material/Radar';
import Settings from '@mui/icons-material/Settings';
import socketService from '../../services/socket.service';
import apiService from '../../services/api.service';
import {usePrivateQuery} from '../../services/PrivateQueryProvider';
import {readScopedResearch} from '../../services/scopedResearch';
import {reviewDepthSnapshot} from '../../services/scopedRadar';

function ScopedRadar(){
  const query=usePrivateQuery('research-observations',{},readScopedResearch);
  const [csv,setCsv]=useState('');
  const [threshold,setThreshold]=useState(30);
  const [label,setLabel]=useState('');
  const [result,setResult]=useState(null);
  const [error,setError]=useState(false);
  const universe=query.data?.brief.rows.map(row=>row.symbol)||[];
  function run(event){
    event.preventDefault();setResult(null);setError(false);
    try{setResult({source:label.trim(),data:reviewDepthSnapshot({csv,universe,threshold}),key:universe.join(',')});}
    catch{setError(true);}
  }
  const visible=result&&result.key===universe.join(',')&&!query.isError?result:null;
  return <Box>
    <PageHeader title="Order flow radar" description="Review explicitly supplied order-book depth totals for saved stocks."/>
    <Alert severity="info" sx={{mb:2}}>No live order-book feed is connected. This is an offline review of a supplied snapshot, not a real-time scan or a trading signal. Source, timestamp and depth coverage are user assertions; no momentum score is inferred.</Alert>
    {query.isError?<Alert severity="warning" action={<Button onClick={()=>query.refetch()}>Retry</Button>}>Saved universe unavailable.</Alert>:!query.data?<Typography>Loading saved universe…</Typography>:<Paper variant="outlined" sx={{p:2,mb:2}}>
      <Stack component="form" spacing={2} onSubmit={run}>
        <Typography>{universe.length} distinct saved stocks</Typography>
        <TextField label="Snapshot source and timestamp" required value={label} onChange={e=>{setLabel(e.target.value);setResult(null);}} slotProps={{htmlInput:{maxLength:120}}}/>
        <TextField label="Order-book depth CSV" multiline minRows={4} maxRows={10} value={csv} onChange={e=>{setCsv(e.target.value);setResult(null);}} slotProps={{htmlInput:{maxLength:60000}}}/>
        <Typography variant="caption">Header: symbol,buyQty,sellQty. Supply one row per NSE instrument from the same snapshot and equivalent book depth. Zero-total or missing rows are not evaluated.</Typography>
        <Typography>Buyer imbalance threshold: {threshold}%</Typography>
        <Slider aria-label="Buyer imbalance threshold" value={threshold} min={10} max={70} step={1} onChange={(_,value)=>{setThreshold(value);setResult(null);}}/>
        <Button type="submit" variant="contained" disabled={!label.trim()||!csv.trim()||query.isFetching}>Review supplied snapshot</Button>
        {error&&<Alert severity="warning">Check the CSV header, unique symbols and whole nonnegative quantities (maximum 500 rows).</Alert>}
      </Stack>
    </Paper>}
    {visible&&<Paper variant="outlined" sx={{p:2}}>
      <Typography variant="h6">Snapshot review</Typography>
      <Typography variant="body2">{visible.source} · User supplied, not verified</Typography>
      <Typography variant="body2">Evaluated {visible.data.covered} / {visible.data.total} saved stocks.</Typography>
      {visible.data.rows.length?<TableContainer><Table size="small" aria-label="Supplied order-book matches"><TableHead><TableRow>{['Symbol','Buy quantity','Sell quantity','Imbalance'].map(label=><TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{visible.data.rows.map(row=><TableRow key={row.symbol}><TableCell>{row.symbol}</TableCell><TableCell>{row.buy}</TableCell><TableCell>{row.sell}</TableCell><TableCell>+{row.pct.toFixed(2)}%</TableCell></TableRow>)}</TableBody></Table></TableContainer>:<Typography>No threshold matches confirmed.</Typography>}
      {visible.data.covered<visible.data.total&&<Alert severity="warning">Partial coverage. Missing stocks were not evaluated.</Alert>}
    </Paper>}
  </Box>;
}
export default function RadarDashboard(){return <><ScopedRadar/><ServerTools><LegacyRadar/></ServerTools></>;}

function LegacyRadar() {
  const [radarStocks, setRadarStocks] = useState([]);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [threshold, setThreshold] = useState(30);
  const [showConfig, setShowConfig] = useState(false);

  useEffect(() => {
    socketService.on('radar_update', (stocks) => {
      setRadarStocks(stocks);
      setLastUpdate(new Date());
    });

    // Load current state on mount
    apiService.get('/radar/stocks').then(res => {
      if (res.data.success) setRadarStocks(res.data.data);
    }).catch(() => {});

    return () => socketService.off('radar_update');
  }, []);

  const applyConfig = async () => {
    try {
      await apiService.post('/radar/config', { imbalanceThreshold: threshold / 100 });
    } catch (e) {
      console.error('Config update failed', e);
    }
  };

  const pressureColor = (score) => {
    if (score >= 70) return 'success.main';
    if (score >= 40) return 'warning.main';
    return 'error.main';
  };

  return (
    <Box>
      <PageHeader title="Order flow radar" description="Order-book imbalance • Requires supported market data and an active market session." actions={<Button startIcon={<Settings />} onClick={() => setShowConfig(!showConfig)} aria-expanded={showConfig} variant="outlined" size="small">Config</Button>} />

      {lastUpdate && <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 1 }}>Updated {lastUpdate.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</Typography>}
      {showConfig && (
        <Card sx={{ mb: 3, bgcolor: 'background.paper' }}>
          <CardContent>
            <Typography variant="subtitle2" gutterBottom>
              Buyer Imbalance Threshold: {threshold}%
            </Typography>
            <Slider
              value={threshold}
              onChange={(_, val) => setThreshold(val)}
              min={10}
              max={70}
              marks={[{ value: 20, label: '20%' }, { value: 30, label: '30%' }, { value: 50, label: '50%' }]}
              sx={{ mb: 2 }}
            />
            <Button variant="contained" size="small" onClick={applyConfig}>
              Apply
            </Button>
          </CardContent>
        </Card>
      )}

      {radarStocks.length === 0 ? (
        <Card sx={{ textAlign: 'center', py: 6 }}>
          <CardContent>
            <RadarIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
            <Typography variant="h6" sx={{ color: "text.secondary" }}>
              No order-flow results available
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Stocks appear when buyers exceed sellers by {threshold}% in the order book. In Live mode this needs a Kite connection and open market hours (9:15–15:30 IST) — see “How Order Flow Radar works” above.
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <TableContainer component={Paper} variant="outlined" sx={{ "& table": { minWidth: 720 } }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Symbol</TableCell>
                <TableCell align="right">Price (₹)</TableCell>
                <TableCell align="right">Change %</TableCell>
                <TableCell align="right">Volume</TableCell>
                <TableCell align="right">Buy Qty</TableCell>
                <TableCell align="right">Sell Qty</TableCell>
                <TableCell>Imbalance</TableCell>
                <TableCell>Pressure Score</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {radarStocks.map((stock) => (
                <TableRow key={stock.symbol} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <TrendingUp sx={{ color: 'success.main', fontSize: 16 }} />
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: "bold" }}>
                          {stock.symbol}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                          {stock.exchange}
                        </Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" sx={{ fontWeight: "bold" }}>
                      ₹{stock.price.toLocaleString('en-IN')}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Chip
                      label={`${stock.change >= 0 ? '+' : ''}${stock.change}%`}
                      size="small"
                      sx={{
                        bgcolor: stock.change >= 0 ? 'success.dark' : 'error.dark',
                        color: 'white',
                        fontSize: '0.7rem'
                      }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2">
                      {(stock.volume || 0).toLocaleString('en-IN')}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" sx={{ color: 'success.main' }}>
                      {stock.buyQty.toLocaleString('en-IN')}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" sx={{ color: 'error.main' }}>
                      {stock.sellQty.toLocaleString('en-IN')}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ minWidth: 160 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(100, (stock.imbalancePct + 100) / 2)}
                        sx={{
                          width: 80,
                          height: 8,
                          borderRadius: 4,
                          bgcolor: 'action.selected',
                          '& .MuiLinearProgress-bar': { bgcolor: 'success.main', borderRadius: 4 }
                        }}
                      />
                      <Typography variant="caption" sx={{ color: 'success.main' }}>
                        +{stock.imbalancePct}%
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Tooltip title="Composite score: 60% imbalance + 40% price momentum">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box
                          sx={{
                            width: 36,
                            height: 36,
                            borderRadius: '50%',
                            bgcolor: pressureColor(stock.score),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'white',
                            fontSize: '0.75rem',
                            fontWeight: 'bold'
                          }}
                        >
                          {stock.score}
                        </Box>
                      </Box>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
