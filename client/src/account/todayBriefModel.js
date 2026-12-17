import { allocation, summarizePortfolio } from './portfolioCostMath.js';

// The private account briefing has no market-observation source yet.
// Priorities describe the saved portfolio, never market events or trade signals.
const symbolPattern=/^[A-Z0-9&-]{1,20}$/;
export function buildToday(holdings,watchlist,{effective=false,complete=true}={}) {
  if(!Array.isArray(holdings)||!Array.isArray(watchlist)||(!effective&&holdings.length>100)||watchlist.length>25||
    watchlist.some(row=>typeof row?.symbol!=='string'||!symbolPattern.test(row.symbol))||
    new Set(watchlist.map(row=>row.symbol)).size!==watchlist.length) return {available:false};
  const portfolio=summarizePortfolio(holdings,watchlist);
  if(!portfolio.available) return {available:false};
  const label=row=>row.exchange==='BSE'?'BSE:'+row.symbol:row.symbol;
  const owned=new Set(portfolio.rows.map(label));
  const rows=portfolio.rows.map(row=>({symbol:label(row),owned:true,tracked:row.tracked,
    weight:complete?allocation(row.cost,portfolio.total):null,source:(['manual','csv'].includes(row.source)||(effective&&['broker','combined'].includes(row.source)))?row.source:'unknown'}));
  const watchOnly=watchlist.filter(row=>!owned.has(row.symbol)).map(row=>row.symbol).sort();
  rows.push(...watchOnly.map(symbol=>({symbol,owned:false,tracked:true,weight:null,source:'watchlist'})));
  return {available:true,rows,uniqueCount:rows.length,holdingCount:owned.size,watchCount:watchlist.length,
    trackedHoldingCount:owned.size-portfolio.untracked.length,untrackedCount:portfolio.untracked.length,
    watchOnlyCount:watchOnly.length,watchCapacity:25-watchlist.length};
}
