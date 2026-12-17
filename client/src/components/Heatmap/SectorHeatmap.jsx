import ServerTools from '../Access/ServerTools';
import { useEffect, useState } from 'react';
import { PageHeader } from '../../design-system/components';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Tooltip,
  Button,
  Chip,
  Alert
} from '@mui/material';
import GridView from '@mui/icons-material/GridView';
import Refresh from '@mui/icons-material/Refresh';
import apiService from '../../services/api.service';
import { readDisplayRefresh } from '../Settings/MarketDataSettings';
import {usePrivateQuery} from '../../services/PrivateQueryProvider';
import {readScopedResearch,sectorObservations,sectorSnapshots} from '../../services/scopedResearch';
import {signedPct} from '../../account/marketPulseMath';

const changeColor = (change) => {
  if (typeof change !== 'number' || !Number.isFinite(change) || change === 0) return '#465364';
  if (change > 2) return '#1b5e20';
  if (change > 1) return '#2e7d32';
  if (change > 0) return '#388e3c';
  if (change > -1) return '#c62828';
  if (change > -2) return '#b71c1c';
  return '#7f0000';
};

const textColor = () => '#fff';

function ScopedSectorHeatmap(){
  const query=usePrivateQuery('research-observations',{},readScopedResearch);
  const market=query.data?.market;
  const snapshots=sectorSnapshots(market);
  let result=null;
  try{if(query.data)result=sectorObservations(market);}catch{/* invalid observation response must not display values */}
  return <Box>
    <PageHeader title="Sector heatmap" description="Compare supplied sector index moves. Equal-area tiles; colour represents close-to-close change."
      actions={<Button variant="outlined" startIcon={<Refresh/>} disabled={query.isFetching} onClick={()=>query.refetch()}>Refresh observations</Button>}/>
    <Typography color="text.secondary" sx={{mb:2}}>Sector performance from the latest available market snapshot.</Typography>
    {query.isError|| (query.data&&!result)?<Alert severity="warning">Sector observations could not be validated. No result is confirmed.</Alert>:!query.data?<Typography>Loading sector observations…</Typography>:<>
      {market&&<Typography variant="caption" display="block" color="text.secondary" sx={{mb:1}}>{market.synthetic?'Synthetic demo · ':''}{market.source} · Close {market.session} vs {market.previousSession} · Not live quotes</Typography>}
      {market?.stale&&<Alert severity="warning" sx={{mb:2}}>Supplied observations are stale or historical. No current comparison is displayed.</Alert>}
      {snapshots.length>0?<><Grid container spacing={2}>{snapshots.map(row=><Grid size={{xs:6,sm:4,md:3}} key={row.symbol}><Card sx={{bgcolor:changeColor(row.change),color:textColor()}}><CardContent><Typography fontWeight={700}>{row.label}</Typography><Typography variant="h5">{signedPct(row.change)}</Typography><Typography variant="caption">{new Date(row.asOf).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</Typography></CardContent></Card></Grid>)}</Grid><Typography variant="body2" color="text.secondary" sx={{my:1}}>Cached index quotes versus provider previous close; not a live stream.</Typography></>:result?.total>0?<><Typography variant="body2" sx={{mb:1}}>Comparable sector indices: {result.covered} / {result.total} supplied</Typography>
        <Grid container spacing={2}>{result.rows.map(row=><Grid size={{xs:6,sm:4,md:3}} key={row.symbol}>
          <Card sx={{bgcolor:changeColor(row.change),color:textColor(),minHeight:100}}><CardContent>
            <Typography variant="subtitle1" fontWeight="bold">{row.label}</Typography>
            <Typography variant="h5" fontWeight="bold">{signedPct(row.change)}</Typography>
            <Typography variant="caption">{row.change===null?'Comparison unavailable':'Sector index'}</Typography>
          </CardContent></Card>
        </Grid>)}</Grid>
      </>:<Alert severity="info">No comparable sector index dataset available for this workspace.</Alert>}
      {market?.groups&&Object.keys(market.groups).length>0&&<>
        <Typography variant="h6" component="h2" sx={{mt:2}}>Average move of supplied stocks</Typography>
        <Typography variant="body2" sx={{mb:2}}>Each comparable stock has equal weight. Select a sector to see its constituents.</Typography>
        <SectorTiles sectors={market.groups}/>
      </>}
    </>}
  </Box>;
}
export default function SectorHeatmap(){return <><ScopedSectorHeatmap/><ServerTools><LegacySectorHeatmap/></ServerTools></>;}

function LegacySectorHeatmap() {
  const [sectors, setSectors] = useState({});
  const [lastUpdate, setLastUpdate] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [source, setSource] = useState(null);
  const [firstLoad, setFirstLoad] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await apiService.get('/heatmap/sectors');
      if (res.data.success) {
        setSectors(res.data.data.sectors || {});
        setError(res.data.data.error || null);
        setSource(res.data.data.source || null);
        setLastUpdate(res.data.data.lastUpdate ? new Date(res.data.data.lastUpdate) : null);
      }
    } catch {
      setError('Could not reach the server');
    } finally {
      setLoading(false);
      setFirstLoad(false);
    }
  };

  const refresh = async () => {
    setLoading(true);
    try {
      const res = await apiService.post('/heatmap/refresh');
      if (res.data.success) {
        setSectors(res.data.data.sectors || {});
        setError(res.data.data.error || null);
        setSource(res.data.data.source || null);
        setLastUpdate(res.data.data.lastUpdate ? new Date(res.data.data.lastUpdate) : null);
      }
    } catch {
      setError('Could not reach the server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const seconds = readDisplayRefresh();
    if (!seconds) return undefined;
    const interval = setInterval(() => { if (!document.hidden) fetchData(); }, seconds * 1000);
    return () => clearInterval(interval);
  }, []);

  const sectorList = Object.values(sectors);

  return (
    <Box>
      <PageHeader title="Sector heatmap" description="Compare sector moves. Each tile has equal area; colour represents price change." actions={<Button startIcon={<Refresh />} onClick={refresh} disabled={loading} variant="outlined" size="small">Refresh</Button>} />

      {lastUpdate && <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 1 }}>Updated {lastUpdate.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</Typography>}
      {source === 'yahoo-indices' && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Showing real NSE sector-index moves from Yahoo Finance (about 15 minutes delayed). Individual stocks per sector appear once Kite is connected.
        </Alert>
      )}
      {source === 'demo' && <Alert severity="info" sx={{ mb: 2 }}>Demo mode — sample sector data.</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}. Press Refresh to try again.</Alert>}

      <SectorTiles sectors={sectors}/>
      {sectorList.length === 0 && (
        <Card sx={{ textAlign: 'center', py: 6 }}>
          <CardContent>
            <GridView sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
            <Typography sx={{ color: "text.secondary" }}>
              {firstLoad || loading
                ? 'Loading sector data…'
                : error ? 'Sector data could not be loaded.' : 'No sector data yet — press Refresh.'}
            </Typography>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}

function SectorTiles({sectors}){
  const [expanded,setExpanded]=useState(null);
  const sectorList=Object.values(sectors);
  return <>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {sectorList.map((sector) => (
          <Grid size={{ xs: 6, sm: 4, md: 3 }} key={sector.name}>
            <Card component="button" type="button" aria-expanded={expanded === sector.name} aria-label={`${sector.name} sector details`}
              onClick={() => setExpanded(expanded === sector.name ? null : sector.name)}
              sx={{
                bgcolor: changeColor(sector.change),
                cursor: 'pointer',
                minHeight: 100, width: '100%', textAlign: 'left',
                '&:hover': { filter: 'brightness(1.08)' },
                border: expanded === sector.name ? '2px solid #fff' : '2px solid transparent'
              }}
            >
              <CardContent sx={{ textAlign: 'center', py: 2 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: textColor(sector.change) }}>
                  {sector.name}
                </Typography>
                <Typography
                  variant="h5"
                  sx={{ fontWeight: "bold", color: textColor(sector.change) }}
                >
                  {typeof sector.change === 'number' && Number.isFinite(sector.change) ? (sector.change > 0 ? '+' : '') + sector.change.toFixed(2) + '%' : '—'}
                </Typography>
                <Typography variant="caption" sx={{ color: textColor(sector.change), opacity: 0.8 }}>
                  {sector.indexOnly ? "sector index" : `${sector.stockCount} stocks`}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {expanded && !sectors[expanded]?.stocks?.length && <Alert severity="info">Constituent data is unavailable for {expanded}.</Alert>}
      {expanded && sectors[expanded]?.stocks?.length > 0 && (
        <Card>
          <CardContent>
            <Typography variant="subtitle1" sx={{ fontWeight: "bold" }} gutterBottom>
              {expanded} — Constituent Stocks
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {sectors[expanded].stocks.map((stock) => (
                <Tooltip
                  key={stock.symbol}
                  title={`Vol: ${stock.volume?.toLocaleString('en-IN')??'Unavailable'}`}
                >
                  <Chip
                    label={`${stock.symbol}  ${stock.change >= 0 ? '+' : ''}${stock.change}%`}
                    size="small"
                    sx={{
                      bgcolor: changeColor(stock.change),
                      color: '#fff',
                      fontWeight: 'bold'
                    }}
                  />
                </Tooltip>
              ))}
            </Box>
          </CardContent>
        </Card>
      )}

  </>;
}
