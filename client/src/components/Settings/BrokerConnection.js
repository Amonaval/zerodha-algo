import React,{useEffect,useState} from 'react';
import {Alert,Box,Button,Chip,Paper,Stack,Table,TableBody,TableCell,TableContainer,TableHead,TableRow,Typography} from '@mui/material';
import axios from 'axios';
const apiService={get:(p,_params,config)=>axios.get('/api'+p,config),post:p=>axios.post('/api'+p,{},{timeout:15000})};
export default function BrokerConnection({compact=false}) {
  const [info,setInfo]=useState(null),[busy,setBusy]=useState(false),[rows,setRows]=useState(null),[error,setError]=useState('');
  const load=()=>apiService.get('/broker/status',{}, {timeout:8000}).then(r=>setInfo(r.data)).catch(()=>setInfo({state:'unavailable',enabled:false}));
  useEffect(()=>{load(); const url=new URL(window.location.href); const result=url.searchParams.get('broker'); if(result){ if(result!=='connected')setError('Broker connection did not complete. Please try again.');url.searchParams.delete('broker');window.history.replaceState(null,'',url.pathname+url.search+url.hash);}},[]);
  async function action(kind) {
    setBusy(true);setError('');
    try {
      if(kind==='connect'){const r=await apiService.post('/broker/connect'); const url=new URL(r.data.loginUrl); if(url.origin!=='https://kite.zerodha.com')throw new Error('Invalid broker URL');window.location.assign(url.href);return;}
      if(kind==='disconnect'){await apiService.post('/broker/disconnect');setRows(null);await load();}
      if(kind==='holdings'){const r=await apiService.get('/broker/holdings',{}, {timeout:15000});setRows(r.data.data);}
    } catch(e){setError(e.response?.data?.error||'Broker service unavailable. Try again.');} finally{setBusy(false);}
  }
  const saved=info?.state==='saved';
  return <Paper variant="outlined" sx={{p:2,mb:2}}>
    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}><Box><Typography variant="h6">Zerodha Kite</Typography><Typography variant="caption" color="text.secondary">Optional read-only portfolio connection</Typography></Box><Chip size="small" variant="outlined" label={!info?'Checking…':saved?'Session saved':info.enabled?'Not connected':'Unavailable'}/></Stack>
    {saved && <Typography variant="caption" display="block" sx={{mt:1}}>Expected expiry: {new Date(info.expiresAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST. The broker may revoke it earlier.</Typography>}
    {!info?.enabled && info && <Typography variant="body2" color="text.secondary" sx={{mt:1}}>Connection requires an enabled server and verified app profile. The watchlist works without Zerodha.</Typography>}
    {info?.enabled && <Stack direction="row" spacing={1} sx={{mt:1.5,flexWrap:'wrap'}}><Button variant="contained" size="small" disabled={busy} onClick={()=>action('connect')}>{saved?'Reconnect':'Connect Zerodha'}</Button>{saved&&<><Button size="small" disabled={busy} onClick={()=>action('holdings')}>Read holdings</Button><Button size="small" disabled={busy} onClick={()=>action('disconnect')}>Disconnect</Button></>}</Stack>}
    {error&&<Alert severity="warning" sx={{mt:1}}>{error}</Alert>}
    {rows&&<TableContainer sx={{mt:2,maxHeight:compact?240:420}}><Table size="small" stickyHeader><TableHead><TableRow><TableCell>Stock</TableCell><TableCell align="right">Quantity</TableCell><TableCell align="right">Average price</TableCell><TableCell align="right">Last price</TableCell></TableRow></TableHead><TableBody>{rows.map((r,i)=><TableRow key={r.exchange+':'+r.symbol+':'+i}><TableCell>{r.symbol}</TableCell><TableCell align="right">{r.quantity??'—'}</TableCell><TableCell align="right">{r.averagePrice??'—'}</TableCell><TableCell align="right">{r.lastPrice??'—'}</TableCell></TableRow>)}</TableBody></Table>{!rows.length&&<Typography variant="body2">No holdings returned.</Typography>}</TableContainer>}
  </Paper>;
}
