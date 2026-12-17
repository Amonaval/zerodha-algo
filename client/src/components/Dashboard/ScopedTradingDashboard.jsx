import {Alert,Box,Button,Grid,Paper,Typography} from '@mui/material';
import {BarChart,Bar,XAxis,YAxis,CartesianGrid,Tooltip,ResponsiveContainer,ReferenceLine} from 'recharts';
import {PageHeader,MetricCard} from '../../design-system/components';
import {useChartPalette} from '../../design-system/charts';
import {usePrivateQuery} from '../../services/PrivateQueryProvider';
import {readPersonal,paperReview,paperDailyOutcomes} from '../../services/scopedPersonal';
import ScopedPaperLedger from '../PaperTradingDashboard/ScopedPaperLedger';
import BrokerActivity from './BrokerActivity';

export default function ScopedTradingDashboard(){
  const chart=useChartPalette();
  const paper=usePrivateQuery('paper',{},context=>readPersonal('paper',context));
  const rules=usePrivateQuery('rules',{},context=>readPersonal('rules',context));
  const summary=paper.data&&!paper.isError?paperReview(paper.data.rows):null;
  const days=summary?paperDailyOutcomes(paper.data.rows):[];
  const drafts=rules.data&&!rules.isError?rules.data.rows.filter(row=>row.kind==='strategy').length:null;
  return <Box>
    <PageHeader title="Trading dashboard" description="Review your manually recorded paper trades and saved strategy drafts."/>
    <Alert severity="info" sx={{mb:2}}>These statistics are paper records only. Gross realized outcomes exclude fees and unrealized positions. Real broker activity is read-only and shown separately.</Alert>
    {paper.isError&&<Alert severity="warning" action={<Button onClick={()=>paper.refetch()}>Retry paper records</Button>}>Paper statistics unavailable.</Alert>}
    {rules.isError&&<Alert severity="warning" action={<Button onClick={()=>rules.refetch()}>Retry saved rules</Button>}>Strategy drafts unavailable.</Alert>}
    <Grid container spacing={2} sx={{mb:2}}>
      <Grid size={{xs:6,md:3}}><MetricCard label="Completed paper trades" value={summary?.completed??'—'}/></Grid>
      <Grid size={{xs:6,md:3}}><MetricCard label="Saved strategy drafts" value={drafts??'—'}/></Grid>
      <Grid size={{xs:6,md:3}}><MetricCard label="Completed paper win rate" value={summary?.winRate==null?'—':summary.winRate+'%'}/></Grid>
      <Grid size={{xs:6,md:3}}><MetricCard label="Gross realized paper outcome" value={summary?'₹'+summary.grossProfit:'—'}/></Grid>
    </Grid>
    {days.length>0&&<Paper variant="outlined" sx={{p:2,mb:2}}>
      <Typography variant="h6">Paper outcomes by close date (UTC)</Typography>
      <Typography variant="caption" color="text.secondary">Last 14 dates with recorded closes; missing dates are not inferred to be zero.</Typography>
      <Box sx={{height:200,minWidth:0}}>
        <ResponsiveContainer width="100%" height="100%"><BarChart data={days}>
          <CartesianGrid stroke={chart.grid}/><XAxis dataKey="date"/><YAxis/><Tooltip formatter={(value,name,item)=>['₹'+item.payload.profit,'Gross realized']}/><ReferenceLine y={0}/><Bar dataKey="chartValue" fill="currentColor"/>
        </BarChart></ResponsiveContainer>
      </Box>
    </Paper>}
    <BrokerActivity/>
    <ScopedPaperLedger readOnly/>
  </Box>;
}
