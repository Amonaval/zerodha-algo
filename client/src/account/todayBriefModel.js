import { allocation, summarizePortfolio } from './portfolioCostMath.js';

// The private account briefing has no market-observation source yet.
// Priorities describe the saved portfolio, never market events or trade signals.
const symbolPattern=/^[A-Z0-9&-]{1,20}$/;
export function buildToday(holdings,watchlist) {
  if(!Array.isArray(holdings)||!Array.isArray(watchlist)||holdings.length>100||watchlist.length>25||
    watchlist.some(row=>typeof row?.symbol!=='string'||!symbolPattern.test(row.symbol))||
    new Set(watchlist.map(row=>row.symbol)).size!==watchlist.length) return {available:false};
  const portfolio=summarizePortfolio(holdings,watchlist);
  if(!portfolio.available) return {available:false};
  const owned=new Set(portfolio.rows.map(row=>row.symbol));
  const rows=portfolio.rows.map(row=>({symbol:row.symbol,owned:true,tracked:row.tracked,
    weight:allocation(row.cost,portfolio.total),source:row.source==='manual'||row.source==='csv'?row.source:'unknown'}));
  const watchOnly=watchlist.filter(row=>!owned.has(row.symbol)).map(row=>row.symbol).sort();
  rows.push(...watchOnly.map(symbol=>({symbol,owned:false,tracked:true,weight:null,source:'watchlist'})));
  return {available:true,rows,uniqueCount:rows.length,holdingCount:owned.size,watchCount:watchlist.length,
    trackedHoldingCount:owned.size-portfolio.untracked.length,untrackedCount:portfolio.untracked.length,
    watchOnlyCount:watchOnly.length,watchCapacity:25-watchlist.length};
}
