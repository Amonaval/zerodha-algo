import {units} from '../account/portfolioCostMath';
import {validateRule} from './rulesContract';

const SCALE=10000n;
const ceil=(n,d)=>(n+d-1n)/d;
const bad=()=>new Error('Invalid backtest input');
const dateValid=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const positive=value=>{const n=units(value);if(n===null)throw bad();return n;};
const whole=(value,max)=>{if(typeof value!=='string'||!/^(0|[1-9]\d{0,8})$/.test(value)||Number(value)>max)throw bad();return BigInt(value);};
function money(value){
  const absolute=value<0n?-value:value;
  const paise=(absolute+50n)/100n;
  return (value<0n&&paise>0n?'-':'')+(paise/100n).toString()+'.'+(paise%100n).toString().padStart(2,'0');
}
export function parseDailyCandles(text){
  if(typeof text!=='string'||text.length>250000)throw bad();
  const lines=text.trim().split(/\r?\n/);
  if(lines.shift()!=='date,open,high,low,close,volume'||lines.length<3||lines.length>2000)throw bad();
  let previous='';
  return lines.map(line=>{
    const fields=line.split(',');
    if(fields.length!==6)throw bad();
    const [date,o,h,l,c,v]=fields;
    if(!dateValid(date)||date<=previous)throw bad();
    previous=date;
    const open=positive(o),high=positive(h),low=positive(l),close=positive(c);
    if(high<open||high<close||low>open||low>close)throw bad();
    return {date,open,high,low,close,volume:whole(v,999999999)};
  });
}
export function simulateSavedDraft({csv,draft,capital,slippageBps,fee}){
  const rule=validateRule(draft);
  if(rule.kind!=='strategy'||!['price_above','price_below'].includes(rule.condition))throw bad();
  const quantity=positive(rule.quantity);
  if(quantity%SCALE!==0n||quantity>1000000n*SCALE)throw bad();
  const qty=quantity/SCALE;
  const start=positive(capital),slip=whole(slippageBps,1000);
  if(typeof fee!=='string'||!/^(0|[1-9]\d{0,5})(?:\.\d{1,2})?$/.test(fee))throw bad();
  const cost=fee==='0'||Number(fee)===0?0n:positive(fee);
  const threshold=positive(rule.threshold),stop=positive(rule.stopLoss),target=positive(rule.takeProfit);
  // Percent values scaled to four decimals: 100% = 1,000,000 units.
  const percent=100n*SCALE;
  const candles=parseDailyCandles(csv);
  let cash=start,position=null,pending=false,skipped=0,peak=start,maxDrawdown=0n;
  const trades=[],equity=[{date:candles[0].date,value:money(start)}];
  function enter(bar){
    const fill=ceil(bar.open*(SCALE+slip),SCALE);
    const debit=fill*qty+cost;
    if(debit>cash){skipped++;return;}
    cash-=debit;
    position={date:bar.date,fill,debit};
  }
  function exit(bar,raw,reason){
    const fill=raw*(SCALE-slip)/SCALE;
    const credit=fill*qty-cost;
    cash+=credit;
    const pnl=credit-position.debit;
    trades.push({entryDate:position.date,exitDate:bar.date,entry:money(position.fill),exit:money(fill),pnl:money(pnl),reason,sign:pnl>0n?1:pnl<0n?-1:0});
    position=null;
  }
  for(let i=0;i<candles.length;i++){
    const bar=candles[i],last=i===candles.length-1;
    // A prior close signal can fill only at a later open. No final-bar entry.
    if(pending&&!position&&!last)enter(bar);
    pending=false;
    if(position){
      const stopPrice=ceil(position.fill*(percent-stop),percent);
      const targetPrice=ceil(position.fill*(percent+target),percent);
      // Gap stop at open, target at limit (no assumed improvement).
      // If both levels are touched intraday, the adverse stop wins.
      if(bar.open<=stopPrice)exit(bar,bar.open,'Stop gap');
      else if(bar.open>=targetPrice)exit(bar,targetPrice,'Target gap');
      else if(bar.low<=stopPrice)exit(bar,stopPrice,'Stop');
      else if(bar.high>=targetPrice)exit(bar,targetPrice,'Target');
      else if(last)exit(bar,bar.close,'End of history');
    }
    const mark=cash+(position?bar.close*qty:0n);
    if(mark>peak)peak=mark;
    const dd=peak>0n?(peak-mark)*10000n/peak:0n;
    if(dd>maxDrawdown)maxDrawdown=dd;
    equity.push({date:bar.date,value:money(mark)});
    if(!position&&!last)pending=rule.condition==='price_above'?bar.close>threshold:bar.close<threshold;
  }
  return {symbol:rule.symbol,exchange:rule.exchange,from:candles[0].date,to:candles.at(-1).date,bars:candles.length,quantity:rule.quantity,
    initial:money(start),final:money(cash),net:money(cash-start),returnPct:Number((cash-start)*10000n/start)/100,
    drawdownPct:Number(maxDrawdown)/100,wins:trades.filter(t=>t.sign===1).length,losses:trades.filter(t=>t.sign===-1).length,flat:trades.filter(t=>t.sign===0).length,skipped,trades,equity};
}
