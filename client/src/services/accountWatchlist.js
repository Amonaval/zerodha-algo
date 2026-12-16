import { accountApi } from '../account/api';
import { ensureCurrent } from './privateQuery';
import { readBrowserProfile,changeBrowserProfile } from './browserWorkspace';

export async function readAccountWatchlist(subject,signal,mode='account'){
  const result=mode==='browser'?{rows:(await readBrowserProfile(subject)).watchlist,cap:25}:await accountApi.watchlist(subject,signal);
  if(!Array.isArray(result.rows)||result.cap!==25||result.rows.length>result.cap||new Set(result.rows.map(row=>row.symbol)).size!==result.rows.length)throw new Error('Invalid watchlist');
  return {cap:result.cap,symbols:result.rows.map(row=>row.symbol),
    items:result.rows.map(row=>({...row,pending:true,status:mode==='browser'?'browser_pending':'account_pending'}))};
}
export async function writeAccountWatchlist(scope,action,body){
  ensureCurrent(scope);
  if(!['account','browser'].includes(scope.mode))throw new Error('Invalid workspace scope');
  if(scope.mode==='browser')await changeBrowserProfile(scope.subject,'watchlist',action,body);
  else await accountApi.workspaceAction(scope.subject,'watchlist/'+action,body);
  ensureCurrent(scope);
  try{return await readAccountWatchlist(scope.subject,undefined,scope.mode);}
  catch{throw new Error('saved_refresh_failed');}
}
export function accountToday(watchlist){
  return {watchlistCount:watchlist.symbols.length,pending:watchlist.symbols,needAttention:[],unchanged:[],
    coverage:watchlist.symbols.map(symbol=>({symbol,reason:'Market comparison not available'})),
    marketAvailable:false,complete:false,comparisonUnavailable:true};
}
