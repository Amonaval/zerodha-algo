// Rule-based descriptive observations, not predictive scores or trade signals.
// Compare exact integer-scaled prices and integer volumes before display rounding.
export function buildAttention(pulse){
  const items=[];
  const impacts=new Map((pulse.contributions||[]).map(row=>[row.symbol,row.change]));
  let volumeCovered=0;
  const available=new Map((pulse.volumeRows||[]).map(row=>[row.symbol,row]));
  for(const row of pulse.rows)available.set(row.symbol,row);
  for(const row of available.values()){
    const delta=row.previous===null?null:row.close-row.previous;
    const abs=delta===null?null:delta<0n?-delta:delta;
    const priceMove=abs!==null&&abs*100n>=row.previous*3n;
    const volumeKnown=Number.isSafeInteger(row.volume)&&row.volume>=0&&Number.isSafeInteger(row.averageVolume20)&&row.averageVolume20>0;
    if(volumeKnown)volumeCovered++;
    const volumeMove=volumeKnown&&BigInt(row.volume)>=BigInt(row.averageVolume20)*2n;
    if(priceMove||volumeMove)items.push({...row,priceMove,volumeMove,impact:impacts.get(row.symbol)??null,volumeRatio:volumeKnown?row.volume/row.averageVolume20:null});
  }
  const magnitude=value=>value===null?0n:value<0n?-value:value;
  items.sort((a,b)=>{
    const owned=Number(b.owned)-Number(a.owned);
    if(owned)return owned;
    const x=magnitude(a.impact),y=magnitude(b.impact);
    if(x!==y)return x>y?-1:1;
    return Number(b.priceMove&&b.volumeMove)-Number(a.priceMove&&a.volumeMove)||Math.abs(b.changePct)-Math.abs(a.changePct)||a.symbol.localeCompare(b.symbol);
  });
  return {items,volumeCovered,complete:pulse.available&&pulse.total>0&&pulse.covered===pulse.total&&volumeCovered===pulse.total};
}
