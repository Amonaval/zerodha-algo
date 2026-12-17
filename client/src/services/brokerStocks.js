import {useEffect,useRef,useState} from 'react';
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

// Only the derived research query is reusable, never a broker response.
// Remove all broker-derived keys on refresh replacement or lost validation.
export function clearBrokerResearch(scope){
  scope.client.removeQueries({predicate:query=>{
    const [prefix,subject,mode,feature,params]=query.queryKey;
    return prefix==='private'&&subject===scope.subject&&mode===scope.mode&&
      feature==='research-observations'&&params?.brokerRead!==undefined;
  }});
}

export function forgetBrokerStocks(scope,issue=false){
  delete scope.brokerStocks;
  clearBrokerResearch(scope);
  scope.brokerIssue=issue;
}

export function showBrokerStocks(scope,report,{confirmMissing=false}={}){
  ensureCurrent(scope);
  if(!['live','demo','account'].includes(scope.mode)||report.synthetic!==false||
    !Array.isArray(report.holdings)||!report.holdings.length||!Number.isFinite(report.connectedAt)||
    !Number.isFinite(report.expiresAt)||report.expiresAt<=Date.now())throw Error('Refresh the broker connection');
  if(missingBrokerRows(scope,report).length&&!confirmMissing)throw Error('Confirm missing broker positions');
  const previous=scope.brokerStocks;
  const rows=reconcileHoldings(report.holdings,[]).map(({symbol,exchange,quantity,t1Quantity,averagePrice,isin,instrumentToken,reviewReason,pendingEligible,lastPrice})=>
    ({symbol,exchange,quantity,t1Quantity,averagePrice,isin,instrumentToken,reviewReason,pendingEligible,lastPrice:Number.isFinite(lastPrice)&&lastPrice>0?lastPrice:null}));
  const receivedAt=Math.max(report.receivedAt??Date.now(),(previous?.receivedAt??0)+1);
  scope.brokerStocks={rows,decisions:previous?.connectedAt===report.connectedAt&&previous.expiresAt===report.expiresAt?previous.decisions:{},connectedAt:report.connectedAt,expiresAt:report.expiresAt,receivedAt};
  scope.brokerIssue=false;
  if(previous)clearBrokerResearch(scope);
}

export function brokerConnectionActive(scope,status,now=Date.now()){
  return !scope.revoked&&Number.isFinite(status?.connectedAt)&&Number.isFinite(status?.expiresAt)&&status.expiresAt>now&&
    (scope.mode==='account'?status.available&&status.synthetic===false&&status.state==='connected':
      ['live','demo'].includes(scope.mode)&&status.enabled&&status.state==='saved');
}

// An ordinary refresh can replace only the reviewed connection and only
// when no previously reviewed instrument disappeared. Initial approval and
// missing instrument confirmation remain explicit in Settings.
export function replaceReviewedBrokerStocks(scope,previous,report){
  ensureCurrent(scope);
  if(!previous||scope.brokerStocks!==previous||previous.expiresAt<=Date.now()||
    report?.connectedAt!==previous.connectedAt||report?.expiresAt!==previous.expiresAt)
    throw Error('Broker connection changed; review required');
  showBrokerStocks(scope,report);
  return scope.brokerStocks;
}

export function validateBrokerStocks(scope,status){
  const snapshot=scope.brokerStocks;
  if(!snapshot||scope.revoked||snapshot.expiresAt<=Date.now()||snapshot.connectedAt!==status?.connectedAt||
     snapshot.expiresAt!==status.expiresAt)return null;
  return brokerConnectionActive(scope,status)?snapshot:null;
}

// The screen sources are independent. A follow is not an investment, and
// a broker row is never presented as a manually entered position.
export function stockSourceRows(ownership,report=[],follows=[],filter='all'){
  if(filter==='watchlist')return follows.map(row=>({symbol:row.symbol,tracked:true,owned:false}));
  if(!ownership)return null;
  const label=row=>row.exchange==='BSE'?'BSE:'+row.symbol:row.symbol;
  const source=filter==='owned'?ownership.manual:filter==='broker'?ownership.zerodha:ownership.combined;
  const saved=source.map(row=>({symbol:label(row),owned:true,source:row.source}));
  const manualSymbols=new Map(ownership.manual.map(row=>[label(row),row.symbol]));
  if(filter==='all')for(const overlap of ownership.overlaps){
    if(overlap.crossExchange&&overlap.decision==='same')manualSymbols.set(label(overlap.row),overlap.existing.symbol);
  }
  const unresolved=new Map(ownership.unresolved.map(item=>[item.row,item.reason]));
  const rows=filter==='owned'?saved:brokerStockRows(saved,report);
  return rows.map(row=>({...row,manual:filter!=='broker'&&manualSymbols.has(row.symbol),
    manualSymbol:filter==='broker'?undefined:manualSymbols.get(row.symbol),ownershipReason:unresolved.get(row.broker)}));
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

// Settings must stop showing a raw report when its reviewed connection changes
// or expires, even when the investor stays on the same page.
export function useBrokerReport(status){
  const [report,setReport]=useState(null);
  const active=report?.synthetic===true||(
    ['connected','saved'].includes(status?.state)&&report?.expiresAt>Date.now()&&
    report.connectedAt===status.connectedAt&&report.expiresAt===status.expiresAt);
  useEffect(()=>{
    if(!report||report.synthetic)return;
    const timer=setTimeout(()=>setReport(null),active?Math.max(0,report.expiresAt-Date.now()):0);
    return ()=>clearTimeout(timer);
  },[active,report]);
  return [active?report:null,setReport];
}

export function useBrokerStocks(scope){
  const [snapshot,setSnapshot]=useState(null);
  const [error,setError]=useState(()=>!!scope.brokerIssue);
  const [connection,setConnection]=useState(null);
  const [refreshing,setRefreshing]=useState(false);
  const refreshRef=useRef(null);
  const report=scope.brokerStocks;
  const eligible=['live','demo','account'].includes(scope.mode);
  useEffect(()=>()=>{refreshRef.current?.abort();},[scope]);
  useEffect(()=>{
    if(!eligible||scope.revoked)return;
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
      if(busy||signal.aborted||scope.revoked||scope.brokerStocks!==report)return;
      busy=true;
      try{
        const status=scope.mode==='account'?await accountApi.brokerStatus(scope.subject,signal):
          (await axios.get('/api/broker/status',{signal,timeout:8000})).data;
        if(signal.aborted||scope.revoked||scope.brokerStocks!==report)return;
        setConnection(status);
        if(!report)return;
        if(validateBrokerStocks(scope,status)){
          scope.brokerIssue=!!report.staleReason;
          setSnapshot(report);
          setError(scope.brokerIssue);
        }else discard();
      }catch{
        if(!signal.aborted&&!scope.revoked&&scope.brokerStocks===report){
          setConnection(null);
          if(report){
            // Keep private memory for revalidation, but don't expose it.
            scope.brokerIssue=true;
            clearBrokerResearch(scope);
            setSnapshot(null);
            setError(true);
          }
        }
      }finally{busy=false;}
    }
    void check();
    const expiry=report?setTimeout(discard,Math.max(0,report.expiresAt-Date.now())):null;
    const interval=setInterval(check,30000);
    window.addEventListener('focus',check);
    return ()=>{
      controller.abort();
      if(expiry!==null)clearTimeout(expiry);
      clearInterval(interval);
      window.removeEventListener('focus',check);
    };
  },[scope,report,eligible]);
  const validated=!scope.revoked&&report===snapshot&&report?.expiresAt>Date.now()?snapshot:null;
  async function refresh(){
    if(!validated||refreshRef.current||scope.revoked||validated.expiresAt<=Date.now())return;
    const controller=new AbortController();
    refreshRef.current=controller;
    const {signal}=controller;
    markBrokerRefresh(scope);
    setError(true);
    setRefreshing(true);
    try{
      let result;
      if(scope.mode==='account')result=await accountApi.brokerHoldings(scope.subject,signal);
      else{
        const response=(await axios.get('/api/broker/holdings',{signal,timeout:15000})).data;
        if(response.success!==true)throw Error('Broker holdings unavailable');
        result={synthetic:false,holdings:response.data,connectedAt:response.connectedAt,expiresAt:response.expiresAt};
      }
      ensureCurrent(scope,signal);
      const next=replaceReviewedBrokerStocks(scope,validated,{...result,receivedAt:Date.now()});
      setSnapshot(next);
      setError(false);
    }catch(error){
      if(!signal.aborted&&!scope.revoked&&scope.brokerStocks===validated){
        if(['broker_not_connected','broker_approval_required','signed_out','workspace_session_changed'].includes(error.message)||
          [401,403,409].includes(error.response?.status)){
          forgetBrokerStocks(scope,true);
          setSnapshot(null);
          setConnection(null);
        }
        setError(true);
      }
    }finally{
      if(refreshRef.current===controller)refreshRef.current=null;
      if(!signal.aborted&&!scope.revoked)setRefreshing(false);
    }
  }
  return {snapshot:validated,error,pending:!!report&&!validated&&!error,refresh,refreshing,
    reviewRequired:!report&&brokerConnectionActive(scope,connection)};
}
