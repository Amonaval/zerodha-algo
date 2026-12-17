import {useEffect,useState} from 'react';
import {Alert,Box,Button,Paper,Stack,Table,TableBody,TableCell,TableContainer,TableHead,TablePagination,TableRow,Typography} from '@mui/material';
import {useQuery} from '@tanstack/react-query';
import axios from 'axios';
import {accountApi} from '../../account/api';
import {usePrivateScope} from '../../services/PrivateQueryProvider';
import {privateReadOptions} from '../../services/privateQuery';

const money=value=>Number.isFinite(value)?'₹'+value.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
const instrument=row=>(row.exchange??'—')+':'+(row.symbol??'—');
const orderColumns=[['Instrument',instrument],['Side',r=>r.side],['Product',r=>r.product],['Quantity',r=>r.quantity],
  ['Filled',r=>r.filledQuantity],['Order price',r=>money(r.price)],['Average price',r=>money(r.averagePrice)],['Status',r=>r.status],['Broker time',r=>r.timestamp]];
const positionColumns=[['Instrument',instrument],['Product',r=>r.product],['Net quantity',r=>r.quantity],
  ['Average price',r=>money(r.averagePrice)],['Last reported price',r=>money(r.lastPrice)],['Reported P&L',r=>money(r.pnl)]];

function ActivityTable({title,rows,columns}){
  const [page,setPage]=useState(0);
  const size=50,current=Math.min(page,Math.max(0,Math.ceil(rows.length/size)-1));
  return <Box>
    <Typography variant="h6">{title} · {rows.length}</Typography>
    {!rows.length?<Typography color="text.secondary">No rows returned by Zerodha.</Typography>:<>
      <TableContainer><Table size="small" aria-label={title}><TableHead><TableRow>
        {columns.map(([label])=><TableCell key={label}>{label}</TableCell>)}
      </TableRow></TableHead><TableBody>
        {rows.slice(current*size,(current+1)*size).map((row,index)=><TableRow key={current*size+index}>
          {columns.map(([label,read])=><TableCell key={label}>{read(row)??'—'}</TableCell>)}
        </TableRow>)}
      </TableBody></Table></TableContainer>
      {rows.length>size&&<TablePagination component="div" count={rows.length} page={current} rowsPerPage={size} rowsPerPageOptions={[size]} onPageChange={(_,next)=>setPage(next)}/>}
    </>}
  </Box>;
}
function Report({scope}){
  const status=useQuery({...privateReadOptions(scope,'broker-activity-status',{},async({signal,subject,mode})=>
    mode==='account'?accountApi.brokerStatus(subject,signal):(await axios.get('/api/broker/status',{signal,timeout:8000})).data),
    staleTime:0,gcTime:0,retry:false,refetchOnMount:'always',refetchOnWindowFocus:'always',refetchInterval:30000});
  const connection=status.data;
  const active=status.isFetchedAfterMount&&!status.isError&&!scope.revoked&&
    connection?.expiresAt>Date.now()&&Number.isFinite(connection.connectedAt)&&
    (scope.mode==='account'?connection.available&&connection.synthetic===false&&connection.state==='connected':connection.enabled&&connection.state==='saved');
  const expiresAt=active?connection.expiresAt:null;
  const connectedAt=active?connection.connectedAt:null;
  const activity=useQuery({...privateReadOptions(scope,'broker-activity',{connectedAt,expiresAt},async({signal,subject,mode})=>{
    const result=mode==='account'?await accountApi.brokerActivity(subject,signal):(await axios.get('/api/broker/activity',{signal,timeout:12000})).data;
    if(result.synthetic!==false||result.connectedAt!==connectedAt||result.expiresAt!==expiresAt||result.expiresAt<=Date.now()||
      !Array.isArray(result.orders)||!Array.isArray(result.positions))throw Error('Broker report unavailable');
    return {...result,receivedAt:Date.now()};
  }),enabled:false,retry:false,gcTime:0});
  const refreshStatus=status.refetch;
  useEffect(()=>{
    if(expiresAt===null)return;
    const timer=setTimeout(()=>void refreshStatus(),Math.max(0,expiresAt-Date.now()));
    return ()=>clearTimeout(timer);
  },[expiresAt,refreshStatus]);
  const report=active&&!activity.isError&&!activity.isFetching?activity.data:null;
  return <Stack spacing={2}>
    {!active&&<Alert severity={status.isError?'warning':'info'}>{status.isFetching?'Checking your private broker session.':'No authorized Zerodha connection is available. Connect in Settings.'}</Alert>}
    {active&&<Button size="small" variant="outlined" disabled={activity.isFetching||status.isFetching} onClick={()=>void activity.refetch()}>{activity.isFetching?'Reading…':'Read orders and net positions'}</Button>}
    {activity.isError&&<Alert severity="warning">Broker activity unavailable. No empty or zero position report is inferred. Check connection and retry.</Alert>}
    {report&&<>
      <Typography variant="caption" color="text.secondary">Read-only Zerodha snapshot received {new Date(report.receivedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST. Broker prices and P&amp;L are reported values, not investment returns.</Typography>
      <ActivityTable title="Broker orders" rows={report.orders} columns={orderColumns}/>
      <ActivityTable title="Broker net positions" rows={report.positions} columns={positionColumns}/>
    </>}
  </Stack>;
}
export default function BrokerActivity(){
  const scope=usePrivateScope();
  const [open,setOpen]=useState(false);
  if(!['account','live','demo'].includes(scope.mode))return null;
  return <Paper variant="outlined" sx={{p:2,mb:2}}>
    <Typography variant="h6">Zerodha activity</Typography>
    <Typography variant="body2" color="text.secondary">Private read-only orders and net positions. Separate from delivery holdings, paper trades and strategies.</Typography>
    <Button size="small" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Hide broker activity':'Open broker activity'}</Button>
    {open&&<Report scope={scope}/>}
  </Paper>;
}
