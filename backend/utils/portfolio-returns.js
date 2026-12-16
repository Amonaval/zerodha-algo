'use strict';
// Compare returns over identical dated close intervals, never positional price levels.
function datedReturns(candles){
 const rows=[];
 for(let i=1;i<candles.length;i++){
   const a=candles[i-1],b=candles[i];
   if(!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||!/^\d{4}-\d{2}-\d{2}$/.test(b.date)||a.date>=b.date||!Number.isFinite(a.close)||a.close<=0||!Number.isFinite(b.close)||b.close<=0)continue;
   rows.push({previousSession:a.date,session:b.date,change:b.close/a.close-1,comparable:true});
 }
 return rows.slice(-60);
}
function alignedReturnCorrelation(xs=[],ys=[]){
 const index=rows=>{
   const result=new Map();
   for(const row of rows){
     if(row?.comparable!==true||!Number.isFinite(row.change)||!/^\d{4}-\d{2}-\d{2}$/.test(row.session)||!/^\d{4}-\d{2}-\d{2}$/.test(row.previousSession)||row.previousSession>=row.session)continue;
     const key=row.previousSession+':'+row.session;
     if(result.has(key))return null;
     result.set(key,row.change);
   }
   return result;
 };
 const a=index(xs),b=index(ys);
 if(!a||!b)return null;
 const keys=[...a.keys()].filter(key=>b.has(key)).sort().slice(-60);
 const n=keys.length;
 if(n<10)return null;
 const mx=keys.reduce((sum,key)=>sum+a.get(key),0)/n,my=keys.reduce((sum,key)=>sum+b.get(key),0)/n;
 let cov=0,sx=0,sy=0;
 for(const key of keys){const x=a.get(key)-mx,y=b.get(key)-my;cov+=x*y;sx+=x*x;sy+=y*y;}
 const denominator=Math.sqrt(sx*sy);
 if(!Number.isFinite(denominator)||denominator<=Number.EPSILON)return null;
 return {r:Math.round(Math.max(-1,Math.min(1,cov/denominator))*100)/100,samples:n};
}
module.exports={datedReturns,alignedReturnCorrelation};
