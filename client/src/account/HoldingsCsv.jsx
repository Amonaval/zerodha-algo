import {useState,useRef} from 'react';
import {Alert,Button,Paper,Stack,Table,TableBody,TableCell,TableContainer,TableHead,TableRow,TextField,Typography} from '@mui/material';
const issueText = {
  invalid_csv:'Invalid CSV structure', invalid_symbol:'Use an uppercase NSE symbol', invalid_decimal:'Use a positive number with up to four decimal places',
  duplicate_symbol:'Duplicate symbol in file', already_exists:'Holding already exists', capacity:'Account limit exceeded',
};
const sampleCsv = 'symbol,quantity,avgPrice\nINFY,7,1234.50\nTCS,2,1000';
export default function HoldingsCsv({disabled,run,setNotice,refresh}){
  const [csv,setCsv] = useState('');
  const [preview,setPreview] = useState(null);
  const [fileName,setFileName] = useState('');
  const [fileLoading,setFileLoading] = useState(false);
  const [fileError,setFileError] = useState('');
  const picker = useRef(null);
  const importDisabled = disabled || fileLoading;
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
  return <>
      <input ref={picker} type="file" accept=".csv,text/csv" aria-label="CSV file" hidden onChange={loadCsv}/>
          <Paper id="account-csv" variant="outlined" sx={{p:{xs:2,sm:3}}}><Stack spacing={2}>
            <Typography variant="h2">Import holdings (CSV)</Typography>
            <Typography color="text.secondary">Use the exact columns symbol, quantity, avgPrice. Export Excel as UTF-8 CSV first. Review before confirmation; existing symbols are never overwritten.</Typography>
            <Stack direction="row" sx={{flexWrap:'wrap',gap:1}}><Button variant="outlined" disabled={importDisabled} onClick={()=>picker.current?.click()}>Choose CSV file</Button><Button onClick={()=>changeCsv(sampleCsv)} disabled={importDisabled}>Use sample CSV</Button></Stack>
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
  </>;
}
