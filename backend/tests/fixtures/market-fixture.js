'use strict';
const {validateSnapshot,project}=require('../../market-preview/service');
function createMarketFixture(){
  const raw={synthetic:true,source:'Synthetic EOD fixture',session:'2026-12-15',previousSession:'2026-12-14',expectedSession:'2026-12-15',
    events:{reviewedThrough:'2026-12-15',coveredSymbols:['INFY','TCS','WIPRO','ABB'],items:[{symbol:'INFY',type:'filing',title:'Sample business disclosure for review',publishedDate:'2026-12-15',eventDate:'2026-12-15'},{symbol:'TCS',type:'results',title:'Sample upcoming results meeting',publishedDate:'2026-12-15',eventDate:'2026-12-20'}]},
    indices:[{symbol:'NIFTY50',close:'26000',previousClose:'25900',comparable:true},{symbol:'NIFTYMIDCAP100',close:'60000',previousClose:'60500',comparable:true}],
    sectors:[{symbol:'NIFTYIT',close:'104',previousClose:'100',comparable:true},{symbol:'NIFTYBANK',close:'98',previousClose:'100',comparable:true},{symbol:'NIFTYAUTO',close:'100',previousClose:null,comparable:false}],
    stocks:[{symbol:'INFY',close:'1200',previousClose:'1250',comparable:true,volume:2500000,averageVolume20:1000000},{symbol:'TCS',close:'1050',previousClose:'1000',comparable:true,volume:900000,averageVolume20:1000000},{symbol:'WIPRO',close:'101',previousClose:'100',comparable:true},{symbol:'ABB',close:'5000',previousClose:'5000',comparable:true}]};
  const snapshot=validateSnapshot(raw,{synthetic:true,now:Date.parse('2026-12-15T12:00:00Z')});
  return {read:async symbols=>project(snapshot,symbols),universe:async()=>structuredClone(snapshot)};
}
module.exports={createMarketFixture};
