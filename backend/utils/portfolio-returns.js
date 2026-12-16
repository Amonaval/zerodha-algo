'use strict';
// Compare returns over identical dated close intervals, never positional price levels.
function datedReturns(candles){
 const rows=[];
 for(let i=1;i<candles.length;i++){
   const a=candles[i-1],b=candles[i];
   if(!validSession(a.date)||!validSession(b.date)||a.date>=b.date||!Number.isFinite(a.close)||a.close<=0||!Number.isFinite(b.close)||b.close<=0)continue;
   rows.push({previousSession:a.date,session:b.date,change:b.close/a.close-1,comparable:true});
 }
 return rows.slice(-60);
}
const {alignedReturnCorrelation,validSession}=require('./portfolio-model.mjs');
module.exports={datedReturns,alignedReturnCorrelation};
