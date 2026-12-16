// Historical, explicitly supplied depth totals only. No acquisition or execution.
const SYMBOL=/^[A-Z0-9&-]{1,20}$/;
const QTY=/^(0|[1-9]\d{0,11})$/;
export function reviewDepthSnapshot({csv,universe,threshold}){
  if(typeof csv!=='string'||csv.length>60000||!Array.isArray(universe)||universe.length>500||universe.some(s=>!SYMBOL.test(s))||!Number.isInteger(threshold)||threshold<10||threshold>70)throw Error('Invalid snapshot');
  const wanted=new Set(universe),seen=new Set(),rows=[];
  const lines=csv.trim().split(/\r?\n/);
  if(lines.shift()!=='symbol,buyQty,sellQty'||lines.length<1||lines.length>500)throw Error('Invalid header or count');
  let covered=0;
  for(const line of lines){
    const parts=line.split(',');
    if(parts.length!==3)throw Error('Invalid row');
    const [symbol,buy,sell]=parts;
    if(!SYMBOL.test(symbol)||seen.has(symbol)||!QTY.test(buy)||!QTY.test(sell))throw Error('Invalid row');
    seen.add(symbol);
    if(!wanted.has(symbol))continue;
    const b=BigInt(buy),s=BigInt(sell),total=b+s;
    if(total===0n)continue;
    covered++;
    // Match the legacy strict threshold, but do not invent momentum scores.
    const delta=b-s;
    if(delta*100n<=BigInt(threshold)*total)continue;
    const pct=Number((delta*10000n+total/2n)/total)/100;
    rows.push({symbol,buy,sell,pct});
  }
  return {rows:rows.sort((a,b)=>b.pct-a.pct||a.symbol.localeCompare(b.symbol)),covered,total:wanted.size};
}
