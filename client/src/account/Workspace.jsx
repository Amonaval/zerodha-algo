import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Divider, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { PageHeader, MetricCard } from '../design-system/components';
import { APP_NAME } from '../design-system/brand';
import BrokerPreview from './BrokerPreview.jsx';
import PortfolioSummary from './PortfolioSummary.jsx';
import AdminPreview from './AdminPreview.jsx';
import TodayBrief from './TodayBrief.jsx';

const emptyHolding = { symbol:'', quantity:'', avgPrice:'' };
const issueText = {
  invalid_csv:'Invalid CSV structure', invalid_symbol:'Use an uppercase NSE symbol', invalid_decimal:'Use a positive number with up to four decimal places',
  duplicate_symbol:'Duplicate symbol in file', already_exists:'Holding already exists', capacity:'Account limit exceeded',
};
const errorText = {
  conflict:'The record changed or already exists. Refresh and review before trying again.',
  preview_conflict:'The import conflicts with existing records. Preview again; nothing was overwritten.',
  preview_changed:'The CSV changed. Preview again before importing.',
  capacity:'Account limit reached.', capacity_review_required:'Account exceeds the supported record limit. Data needs review.',
  invalid_csv:'Use the exact CSV headers and no more than 100 rows.',
  invalid_symbol:'Enter a valid uppercase NSE symbol.',
  invalid_decimal:'Enter positive decimal values, up to four decimal places.',
};
const sampleCsv = 'symbol,quantity,avgPrice\nINFY,7,1234.50\nTCS,2,1000';
export default function Workspace({ api, session, onSessionLost, onSignOut, signingOut, embedded=false, section='today', unavailablePath='' }) {
  const [data,setData] = useState(null);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [form,setForm] = useState(emptyHolding);
  const [editing,setEditing] = useState(null);
  const [watch,setWatch] = useState('');
  const [csv,setCsv] = useState('');
  const [preview,setPreview] = useState(null);
  const [fileName,setFileName] = useState('');
  const [fileLoading,setFileLoading] = useState(false);
  const [fileError,setFileError] = useState('');
  const picker = useRef(null);
  const sequence = useRef(0);
  const invalidate = useCallback(() => { sequence.current++; }, []);
  const handleError = useCallback(e => {
    if (['signed_out','workspace_session_changed','authentication_required'].includes(e.message)) onSessionLost();
    else setError(errorText[e.message] || 'Unable to confirm the request. Refresh before retrying.');
  },[onSessionLost]);
  const refresh = useCallback(async () => {
    const attempt = ++sequence.current;
    try {
      const result = await api.workspace(session);
      if (attempt !== sequence.current) return;
      if (!Array.isArray(result.holdings) || !Array.isArray(result.watchlist)) throw new Error('unavailable');
      setData({...result,receivedAt:Date.now()}); setError('');
    } catch(e) {
      if (attempt === sequence.current) { setData(null); handleError(e); }
    }
  },[api,session,handleError]);
  useEffect(()=>{
    void refresh();
    const focus = () => { void refresh(); };
    window.addEventListener('focus',focus);
    return () => { invalidate(); window.removeEventListener('focus',focus); };
  },[refresh,invalidate]);
  async function run(action,body,onSuccess) {
    if (busy || signingOut) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result=await api.workspaceAction(session,action,body);
      await onSuccess(result);
    } catch(e) { handleError(e); }
    finally { setBusy(false); }
  }
  const disabled = busy || signingOut || !data;
  const importDisabled = disabled || fileLoading;
  const saveHolding = e => {
    e.preventDefault();
    const action = editing ? 'holdings/update' : 'holdings/add';
    const payload = editing ? {...form,revision:editing} : form;
    void run(action,payload,async()=>{
      setForm(emptyHolding); setEditing(null); setPreview(null); setNotice('Holding saved.'); await refresh();
    });
  };
  const addWatch = (value) => run('watchlist/add',{symbol:value},async()=>{
    setWatch(''); setNotice('Stock added to watchlist.'); await refresh();
  });
  const remove = (kind,row) => {
    if (!window.confirm('Remove ' + row.symbol + ' from ' + (kind==='holdings'?'holdings':'watchlist') + '?')) return;
    void run(kind+'/remove',{symbol:row.symbol,revision:row.revision},async()=>{
      setPreview(null); setNotice('Removed.'); await refresh();
    });
  };
  const changeCsv = value => { setCsv(value); setPreview(null); setFileName(''); setFileError(''); };
  const loadCsv = async event => {
    // Capture the file and input synchronously. The native picker can trigger
    // window focus before change; do not unmount the picker during refresh.
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setCsv(''); setPreview(null); setFileName(file.name); setFileError('');
    if (!/\.csv$/i.test(file.name)) { setFileError('Choose a .csv file. Export Excel as UTF-8 CSV first.'); return; }
    if (!file.size) { setFileError('The selected CSV file is empty.'); return; }
    if (file.size > 48000) { setFileError('CSV file exceeds 48 KB.'); return; }
    setFileLoading(true);
    try {
      const content = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      if (!content.trim() || content.includes('\0')) throw new Error('invalid file');
      setCsv(content);
    } catch { setFileError('Unable to read this CSV. Save it as UTF-8 CSV and try again.'); }
    finally { setFileLoading(false); }
  };
  const showToday=!embedded||section==='all'||section==='today';
  const showPortfolio=!embedded||section==='all'||section==='portfolio';
  const showStocks=!embedded||section==='all'||section==='stocks';
  const showSettings=!embedded||section==='all'||section==='settings';
  const gatedLabels={'/alerts':'Alerts','/opportunities':'Research Priority','/scanner':'Scanner','/radar':'Order Radar','/heatmap':'Sector Heatmap','/filter':'Stock Filter','/strategies':'Strategies','/backtest':'Backtest','/journal':'Trade Journal','/trades':'Trade History','/attribution':'Attribution','/dashboard':'Dashboard'};
  return (
    <Box sx={embedded?{minWidth:0}:{maxWidth:1200,mx:'auto',p:{xs:2,sm:3,md:4}}}>
      <input ref={picker} type="file" accept=".csv,text/csv" aria-label="CSV file" hidden onChange={loadCsv}/>
      <Stack spacing={2.5}>
        {!embedded&&<>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
          <Typography color="primary.main" fontWeight={700}>{APP_NAME.toUpperCase()}</Typography>
          <Stack direction="row" gap={1} alignItems="center"><Chip label="Account verified" color="success" variant="outlined"/><Button onClick={onSignOut} disabled={signingOut}>Sign out</Button></Stack>
        </Stack>
        <Typography variant="h1">Your research workspace</Typography>
        <Typography color="text.secondary">Add the stocks you own and follow. These are manual records, not live market prices or broker balances.</Typography>
        <Alert severity="info">Development workspace. Market observations depend on a separately approved EOD source; legacy data import is not enabled. Multi-user broker connection remains approval-gated.</Alert>
        </>}
        {embedded&&section!=='today'&&section!=='all'&&<PageHeader title={section==='stocks'?'My Stocks':section==='portfolio'?'Portfolio intelligence':section==='settings'?'Profile & settings':gatedLabels[unavailablePath]||'Page unavailable'}/>}
        {embedded&&section==='all'&&<Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}><Chip label="Account verified" color="success" variant="outlined"/><Button onClick={onSignOut} disabled={signingOut}>Sign out of account</Button></Stack>}
        {embedded&&section!=='unavailable'&&<Alert severity="info">This verified account workspace is separate from the existing local profile. Manual holdings and CSV work without Zerodha. Market values depend on approved data.</Alert>}
        {embedded&&section==='unavailable'&&<Alert severity="info">This existing tool is preserved in the local legacy application. Its account-safe data integration is not available yet. No legacy data is loaded here.</Alert>}
        {notice && <Alert severity="success">{notice}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        {section!=='unavailable'&&<Button sx={{alignSelf:'flex-start'}} variant="outlined" disabled={busy||signingOut} onClick={()=>{setPreview(null);void refresh();}}>Refresh workspace</Button>}
        {!data && !error && <CircularProgress size={28} aria-label="Loading workspace"/>}
        {data && <>
          {showToday&&<>
          <TodayBrief embedded={embedded&&section!=='all'} holdings={data.holdings} watchlist={data.watchlist} market={data.market} receivedAt={data.receivedAt} disabled={disabled} onTrack={symbol=>void addWatch(symbol)}/>
          <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'1fr 1fr'},gap:2}}>
            <MetricCard label="Holdings" value={data.holdings.length}/>
            <MetricCard label="Tracked stocks" value={data.watchlist.length}/>
          </Box>
          </>}
          {showSettings&&data.adminAccess===true&&<AdminPreview api={api} session={session} onSessionLost={onSessionLost} disabled={disabled}/>}
          {showPortfolio&&<PortfolioSummary embedded={embedded} holdings={data.holdings} watchlist={data.watchlist} market={data.market}/>}
          {showSettings&&<BrokerPreview workspaceHoldings={data.holdings} api={api} session={session} onSessionLost={onSessionLost} disabled={disabled} status={data.brokerStatus} onRefresh={refresh} onStatusChange={result=>{invalidate();setData(old=>old?{...old,brokerStatus:result}:old);}}/>}
          {showPortfolio&&<>
          <Paper id="account-holdings" variant="outlined" sx={{p:{xs:2,sm:3}}}>
            <Stack spacing={2}>
              <Typography variant="h2">Holdings</Typography>
              {!data.holdings.length && <Typography color="text.secondary">Start with a holding you own, or import a CSV below.</Typography>}
              <Stack component="form" spacing={1.5} onSubmit={saveHolding}>
                <Typography fontWeight={600}>{editing?'Edit holding':'Add holding'}</Typography>
                <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'1fr 1fr 1fr'},gap:1.5}}>
                  <TextField label="Holding symbol" required value={form.symbol} disabled={disabled||!!editing} onChange={e=>setForm({...form,symbol:e.target.value.toUpperCase()})}/>
                  <TextField label="Quantity" required value={form.quantity} disabled={disabled} onChange={e=>setForm({...form,quantity:e.target.value})} slotProps={{htmlInput:{inputMode:'decimal'}}}/>
                  <TextField label="Average buy price (₹)" required value={form.avgPrice} disabled={disabled} onChange={e=>setForm({...form,avgPrice:e.target.value})} slotProps={{htmlInput:{inputMode:'decimal'}}}/>
                </Box>
                <Stack direction="row" gap={1}><Button type="submit" variant="contained" disabled={disabled}>{editing?'Save changes':'Add holding'}</Button>{editing&&<Button onClick={()=>{setEditing(null);setForm(emptyHolding);}} disabled={disabled}>Cancel edit</Button>}</Stack>
              </Stack>
              {!!data.holdings.length && <TableContainer><Table size="small" aria-label="Holdings"><TableHead><TableRow><TableCell>Symbol</TableCell><TableCell>Quantity</TableCell><TableCell>Avg. cost (₹)</TableCell><TableCell>Source</TableCell><TableCell>Actions</TableCell></TableRow></TableHead><TableBody>
                {data.holdings.map(row=><TableRow key={row.symbol}><TableCell>{row.symbol}</TableCell><TableCell>{row.quantity}</TableCell><TableCell>{row.avgPrice}</TableCell><TableCell>{row.source}</TableCell><TableCell><Stack direction="row" flexWrap="wrap" gap={.5}>
                  <Button size="small" disabled={disabled} aria-label={'Edit '+row.symbol} onClick={()=>{setForm({symbol:row.symbol,quantity:row.quantity,avgPrice:row.avgPrice});setEditing(row.revision);}}>Edit</Button>
                  <Button size="small" disabled={disabled||data.watchlist.some(x=>x.symbol===row.symbol)} aria-label={'Track '+row.symbol} onClick={()=>void addWatch(row.symbol)}>Track</Button>
                  <Button size="small" color="error" disabled={disabled} aria-label={'Remove holding '+row.symbol} onClick={()=>remove('holdings',row)}>Remove</Button>
                </Stack></TableCell></TableRow>)}
              </TableBody></Table></TableContainer>}
            </Stack>
          </Paper>
          <Paper id="account-csv" variant="outlined" sx={{p:{xs:2,sm:3}}}><Stack spacing={2}>
            <Typography variant="h2">Import holdings (CSV)</Typography>
            <Typography color="text.secondary">Use the exact columns symbol, quantity, avgPrice. Export Excel as UTF-8 CSV first. Review before confirmation; existing symbols are never overwritten.</Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}><Button variant="outlined" disabled={importDisabled} onClick={()=>picker.current?.click()}>Choose CSV file</Button><Button onClick={()=>changeCsv(sampleCsv)} disabled={importDisabled}>Use sample CSV</Button></Stack>
            {fileLoading && <Alert severity="info">Reading CSV file…</Alert>}
            {fileError && <Alert severity="error">{fileError}</Alert>}
            {fileName && !fileLoading && !fileError && <Alert severity="success">Loaded {fileName}. Select Preview import to review the records.</Alert>}
            <TextField label="CSV contents" multiline minRows={4} value={csv} onChange={e=>changeCsv(e.target.value)} disabled={importDisabled} slotProps={{htmlInput:{maxLength:48000}}}/>
            <Button variant="outlined" sx={{alignSelf:'flex-start'}} disabled={importDisabled||!csv.trim()} onClick={()=>void run('holdings/preview',{csv},async result=>setPreview(result))}>Preview import</Button>
            {preview && <Stack spacing={1.5}>
              <Alert severity={preview.canImport?'success':'warning'}>{preview.rows.length} valid-format rows · {preview.issues.length} issues. Nothing imported yet.</Alert>
              {preview.issues.map((issue,i)=><Typography key={i} color="error" variant="body2">{issue.rowNumber?'Row '+issue.rowNumber+': ':''}{issueText[issue.code]||'Review this row'}</Typography>)}
              <TableContainer><Table size="small" aria-label="Import preview"><TableHead><TableRow><TableCell>Row</TableCell><TableCell>Symbol</TableCell><TableCell>Quantity</TableCell><TableCell>Avg. cost (₹)</TableCell></TableRow></TableHead><TableBody>{preview.rows.map(row=><TableRow key={row.rowNumber}><TableCell>{row.rowNumber}</TableCell><TableCell>{row.symbol}</TableCell><TableCell>{row.quantity}</TableCell><TableCell>{row.avgPrice}</TableCell></TableRow>)}</TableBody></Table></TableContainer>
              <Button variant="contained" sx={{alignSelf:'flex-start'}} disabled={importDisabled||!preview.canImport} onClick={()=>void run('holdings/import',{csv,digest:preview.digest},async result=>{setNotice('Imported '+result.imported+' holdings.');changeCsv('');await refresh();})}>Confirm import</Button>
            </Stack>}
          </Stack></Paper>
          </>}
          {showStocks&&<Paper id="account-watchlist" variant="outlined" sx={{p:{xs:2,sm:3}}}><Stack spacing={2}>
            <Typography variant="h2">{embedded?'Followed stocks':'My Stocks'}</Typography>
            <Typography color="text.secondary">Select stocks to follow (up to 25). Tracking a stock does not create a holding.</Typography>
            <Stack component="form" direction={{xs:'column',sm:'row'}} gap={1} onSubmit={e=>{e.preventDefault();void addWatch(watch);}}>
              <TextField label="Watchlist symbol" required value={watch} onChange={e=>setWatch(e.target.value.toUpperCase())} disabled={disabled}/>
              <Button type="submit" variant="contained" disabled={disabled||!watch}>Add stock</Button>
            </Stack>
            {data.watchlist.map(row=><Stack direction="row" alignItems="center" justifyContent="space-between" key={row.symbol}><Typography>{row.symbol}</Typography><Button color="error" size="small" disabled={disabled} aria-label={'Remove tracked '+row.symbol} onClick={()=>remove('watchlist',row)}>Remove</Button></Stack>)}
          </Stack></Paper>}
        </>}
        <Divider/><Typography variant="caption" color="text.secondary">Research only. No order execution.</Typography>
      </Stack>
    </Box>
  );
}
