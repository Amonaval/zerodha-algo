// Workspace acquisition-cost analytics, not live valuation or tax-lot accounting.
// Inputs follow the server's exact decimal-string contract (four places).
export function units(value) {
  if (typeof value !== 'string' || !/^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const result = BigInt(whole) * 10000n + BigInt(fraction.padEnd(4, '0'));
  return result > 0n && result <= 1000000000000n ? result : null;
}
const round = (n,d) => (n + d/2n)/d;
export function rupees(cost) {
  // Products are scaled by 10^8; round only for display in paise.
  const paise=round(cost,1000000n);
  return '₹'+(paise/100n).toLocaleString('en-IN')+'.'+String(paise%100n).padStart(2,'0');
}
export function allocation(cost,total) {
  if (total===0n) return null;
  const points=round(cost*10000n,total);
  return Number(points)/100;
}
export function summarizePortfolio(holdings,watchlist) {
  const seen=new Set(), tracked=new Set(watchlist.map(row=>row.symbol));
  const rows=[];
  for(const row of holdings){
    const quantity=units(row?.quantity),price=units(row?.avgPrice);
    if(quantity===null||price===null||typeof row?.symbol!=='string'||!/^[A-Z0-9&-]{1,20}$/.test(row.symbol)||seen.has(row.symbol)) return {available:false};
    seen.add(row.symbol);
    rows.push({symbol:row.symbol,cost:quantity*price,tracked:tracked.has(row.symbol),source:row.source});
  }
  rows.sort((a,b)=>a.cost===b.cost?a.symbol.localeCompare(b.symbol):a.cost>b.cost?-1:1);
  const total=rows.reduce((sum,row)=>sum+row.cost,0n);
  const topFive=rows.slice(0,5).reduce((sum,row)=>sum+row.cost,0n);
  return {available:true,total,rows,largestWeight:rows.length?allocation(rows[0].cost,total):null,topFiveWeight:allocation(topFive,total),untracked:rows.filter(row=>!row.tracked).map(row=>row.symbol)};
}

// Current supplied close valuation is separate from prior-close comparability.
// Never substitute cost for a missing mark or mix sessions/partial sums into a total.
export function summarizeValuation(holdings,watchlist,market){
  const cost=summarizePortfolio(holdings,watchlist);
  const empty={available:false,covered:0,total:Array.isArray(holdings)?holdings.length:0,value:null,profit:null,coveredValue:null,coveredCost:null,largestWeight:null};
  if(!cost.available||!market||market.stale!==false||!Array.isArray(market.stocks))return empty;
  const marks=new Map(market.stocks.map(row=>[row.symbol,units(row.close)]));
  let value=0n,coveredCost=0n,largest=0n,covered=0;
  for(const row of holdings){
    const mark=marks.get(row.symbol),quantity=units(row.quantity);
    if(mark===null||mark===undefined||quantity===null)continue;
    const amount=quantity*mark;
    value+=amount;coveredCost+=quantity*units(row.avgPrice);covered++;
    if(amount>largest)largest=amount;
  }
  const complete=holdings.length>0&&covered===holdings.length;
  return {available:covered>0,covered,total:holdings.length,value:complete?value:null,profit:complete?value-coveredCost:null,
    coveredValue:covered?value:null,coveredCost:covered?coveredCost:null,largestWeight:complete?allocation(largest,value):null};
}
