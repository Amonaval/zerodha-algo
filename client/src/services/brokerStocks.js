import {useEffect,useState} from 'react';
import axios from 'axios';
import {accountApi} from '../account/api';
import {reconcileHoldings} from '../account/reconciliation';
import {ensureCurrent} from './privateQuery';

// A reviewed report lives only on the active private scope. It never goes into
// the saved workspace, follow list or backups. Only exact NSE identifiers
// can supplement authorized daily research, independently of settlement.
const isNse=row=>row.exchange==='NSE'&&typeof row.symbol==='string'&&/^[A-Z0-9&-]{1,20}$/.test(row.symbol);
export function brokerResearchSymbols(rows){
  return [...new Set(rows.filter(isNse).map(row=>row.symbol))].sort();
}
const rowKey=row=>JSON.stringify([row.exchange??null,row.symbol??null,row.isin??null,row.instrumentToken??null]);

export function missingBrokerRows(scope,report){
  const previous=scope.brokerStocks;
  if(!previous||previous.connectedAt!==report?.connectedAt||previous.expiresAt!==report?.expiresAt||
    !Array.isArray(report?.holdings))return [];
  const next=new Set(report.holdings.map(rowKey));
  return previous.rows.filter(row=>!next.has(rowKey(row)));
}

export function markBrokerRefresh(scope){
  ensureCurrent(scope);
  if(scope.brokerStocks)scope.brokerStocks.staleReason='Refresh requires review';
  scope.brokerIssue=true;
}

export function forgetBrokerStocks(scope,issue=false){
  delete scope.brokerStocks;
  scope.brokerIssue=issue;
}

export function showBrokerStocks(scope,report,{confirmMissing=false}={}){
  ensureCurrent(scope);
  if(!['live','demo','account'].includes(scope.mode)||report.synthetic!==false||
    !Array.isArray(report.holdings)||!report.holdings.length||!Number.isFinite(report.connectedAt)||
    !Number.isFinite(report.expiresAt)||report.expiresAt<=Date.now())throw Error('Refresh the broker connection');
  if(missingBrokerRows(scope,report).length&&!confirmMissing)throw Error('Confirm missing broker positions');
  const previous=scope.brokerStocks;
  const rows=reconcileHoldings(report.holdings,[]).map(({symbol,exchange,quantity,t1Quantity,averagePrice,isin,instrumentToken,reviewReason,lastPrice})=>
    ({symbol,exchange,quantity,t1Quantity,averagePrice,isin,instrumentToken,reviewReason,lastPrice:Number.isFinite(lastPrice)&&lastPrice>0?lastPrice:null}));
  scope.brokerStocks={rows,decisions:previous?.connectedAt===report.connectedAt&&previous.expiresAt===report.expiresAt?previous.decisions:{},connectedAt:report.connectedAt,expiresAt:report.expiresAt,receivedAt:report.receivedAt??Date.now()};
  scope.brokerIssue=false;
}

export function validateBrokerStocks(scope,status){
  const snapshot=scope.brokerStocks;
  if(!snapshot||scope.revoked||snapshot.expiresAt<=Date.now()||snapshot.connectedAt!==status?.connectedAt||
     snapshot.expiresAt!==status.expiresAt)return null;
  const active=scope.mode==='account'
    ?status.available&&status.synthetic===false&&status.state==='connected'
    :status.enabled&&status.state==='saved';
  return active?snapshot:null;
}

export function brokerStockRows(saved,report){
  const rows=saved.slice();
  const bySymbol=new Map(rows.map((row,index)=>[row.symbol,index]));
  for(const broker of report){
    const nse=isNse(broker);
    const symbol=nse?broker.symbol:(broker.exchange||'—')+':'+(broker.symbol||'—');
    const index=bySymbol.get(symbol);
    if(index!==undefined&&!rows[index].broker)rows[index]={...rows[index],broker,pending:!nse,
      brokerOnly:!rows[index].tracked&&rows[index].source==='broker'};
    else rows.push({symbol,broker,brokerOnly:true,pending:!nse});
  }
  return rows;
}

export function useBrokerStocks(scope){
  const [snapshot,setSnapshot]=useState(null);
  const [error,setError]=useState(()=>!!scope.brokerIssue);
  useEffect(()=>{
    const report=scope.brokerStocks;
    if(!report)return;
    const controller=new AbortController();
    const {signal}=controller;
    let busy=false;
    function discard(){
      if(signal.aborted||scope.brokerStocks!==report)return;
      forgetBrokerStocks(scope,true);
      setSnapshot(null);
      setError(true);
      controller.abort();
    }
    async function check(){
      if(busy||signal.aborted||scope.brokerStocks!==report)return;
      busy=true;
      try{
        const status=scope.mode==='account'?await accountApi.brokerStatus(scope.subject,signal):
          (await axios.get('/api/broker/status',{signal,timeout:8000})).data;
        if(signal.aborted||scope.brokerStocks!==report)return;
        if(validateBrokerStocks(scope,status)){
          scope.brokerIssue=!!report.staleReason;
          setSnapshot(report);
          setError(scope.brokerIssue);
        }else discard();
      }catch{
        // A transport failure is not evidence that shares vanished. Retain
        // private memory for revalidation, but do not expose it without status.
        if(!signal.aborted&&scope.brokerStocks===report){
          scope.brokerIssue=true;
          setSnapshot(null);
          setError(true);
        }
      }
      finally{busy=false;}
    }
    void check();
    const expiry=setTimeout(discard,Math.max(0,report.expiresAt-Date.now()));
    const interval=setInterval(check,30000);
    window.addEventListener('focus',check);
    return ()=>{
      controller.abort();
      clearTimeout(expiry);
      clearInterval(interval);
      window.removeEventListener('focus',check);
    };
  },[scope]);
  const validated=scope.revoked?null:scope.brokerStocks===snapshot?snapshot:null;
  return {snapshot:validated,error,pending:!!scope.brokerStocks&&!validated&&!error};
}
