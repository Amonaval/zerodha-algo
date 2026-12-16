import {useState} from 'react';
import {Alert,Button,Box} from '@mui/material';
import HoldingsCsv from '../../account/HoldingsCsv';
import {usePrivateScope} from '../../services/PrivateQueryProvider';
import {ensureCurrent,invalidatePrivateFeatures} from '../../services/privateQuery';
import {importBrowserHoldings,readBrowserProfile} from '../../services/browserWorkspace';
import {accountApi} from '../../account/api';
import api from '../../services/api.service';
import {parseRows,checkRows} from '../../../../backend/workspace/csv-rows.mjs';

async function exchange(scope,action,body){
  const {subject,mode}=scope;
  if(mode==='account')return accountApi.workspaceAction(subject,action,body);
  if(mode==='browser'){
    const current=await readBrowserProfile(subject);
    const preview=checkRows(parseRows(body.csv),current.holdings);
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.csv));
    preview.digest=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
    ensureCurrent(scope);
    if(action==='holdings/preview')return preview;
    if(!preview.canImport||preview.digest!==body.digest)throw Error('conflict');
    return importBrowserHoldings(subject,preview.rows);
  }
  return (await api.post('/portfolio/'+action,{...body,profile:subject,mode})).data;
}
export default function HoldingsExchange({holdings}){
  const scope=usePrivateScope();
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState(false);
  async function run(action,body,success){
    setBusy(true);setNotice('');setError(false);
    try{
      ensureCurrent(scope);
      const result=await exchange(scope,action,body);
      ensureCurrent(scope);
      await success(result);
    }catch{setError(true);}
    finally{setBusy(false);}
  }
  function download(){
    ensureCurrent(scope);
    const lines=holdings.map(({symbol,quantity,avgPrice})=>[
      /^[=+@-]/.test(symbol)?"'"+symbol:symbol,quantity,avgPrice
    ].join(','));
    const url=URL.createObjectURL(new Blob([['symbol,quantity,avgPrice',...lines].join('\r\n')],{type:'text/csv'}));
    const link=document.createElement('a');
    link.href=url;link.download='equitysaar-holdings.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <Box sx={{my:2}}>
    <HoldingsCsv disabled={busy||!holdings} run={run} setNotice={setNotice}
      refresh={()=>invalidatePrivateFeatures(scope,['holdings','research-observations','portfolio','today'])}/>
    {notice&&<Alert severity="success">{notice}</Alert>}
    {error&&<Alert severity="warning">Import could not be confirmed. Check the format and current holdings before previewing again.</Alert>}
    <Button onClick={download} disabled={!holdings?.length||busy}>Export holdings CSV</Button>
  </Box>;
}
