// Reserved browser-only IDs. Never use these as hosted or legacy credentials.
export const SAMPLE_PROFILES=Object.freeze([
 {id:'00000000-0000-4000-8000-000000000101',name:'The beginner',description:'Five core holdings, watchlist and first research review.'},
 {id:'00000000-0000-4000-8000-000000000102',name:'The wealth builder',description:'Diversified holdings, virtual basket, alerts and portfolio research.'},
 {id:'00000000-0000-4000-8000-000000000103',name:'The active researcher',description:'Research watchlist, paper trades and strategy drafts.'}
]);
export const isSampleProfile=id=>SAMPLE_PROFILES.some(row=>row.id===id);
const holdings=[
 [['INFY','20','1450'],['TCS','10','3400'],['SBIN','80','620'],['HDFCBANK','30','1500'],['RELIANCE','15','2400']],
 [['INFY','180','1400'],['TCS','120','3500'],['SBIN','500','610'],['HDFCBANK','200','1550'],['RELIANCE','120','2350'],['ICICIBANK','200','950'],['ITC','300','420'],['TITAN','80','3000'],['SUNPHARMA','160','1300'],['MARUTI','20','11000'],['NTPC','400','300'],['DLF','150','800'],['HINDALCO','200','620'],['POWERGRID','250','280'],['HCLTECH','120','1450']],
 [['INFY','40','1450'],['SBIN','100','620'],['WIPRO','50','440'],['ICICIBANK','25','1020']]
];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
export function samplePortable(profileId){
 const i=SAMPLE_PROFILES.findIndex(row=>row.id===profileId);
 if(i<0)throw Error('Unknown sample profile');
 const profile=SAMPLE_PROFILES[i];
 const positions=holdings[i].map(([symbol,quantity,avgPrice])=>({symbol,quantity,avgPrice}));
 const symbols=[...new Set([...positions.map(row=>row.symbol),...(i===2?['TCS','RELIANCE','HCLTECH','DLF','TATASTEEL','MARUTI','TECHM','AXISBANK']:[])])];
 const paper=i===0?[]:[
  {id:id(201),symbol:'INFY',quantity:'10',entryPrice:'1450',exitPrice:'1520',openedAt:'2026-12-10T04:00:00.000Z',closedAt:'2026-12-11T09:00:00.000Z'},
  {id:id(202),symbol:'SBIN',quantity:'20',entryPrice:'630',exitPrice:null,openedAt:'2026-12-11T04:00:00.000Z',closedAt:null}
 ];
 const virtual=i===0?[]:[{id:id(301),name:'Research basket',positions:positions.slice(0,3),observations:[{date:'2026-12-10',value:'100000'},{date:'2026-12-11',value:'103000'}]}];
 const rules=i===0?[]:[{id:id(401),kind:'alert',name:'Review INFY above 1600',symbol:'INFY',exchange:'NSE',condition:'price_above',threshold:'1600',enabled:true},...(i===2?[{id:id(402),kind:'strategy',name:'RSI practice',symbol:'SBIN',exchange:'NSE',condition:'rsi_below',threshold:'30',quantity:'10',stopLoss:'2',takeProfit:'5'}]:[])];
 return {version:4,name:'Sample · '+profile.name,watchlist:symbols.map(symbol=>({symbol})),holdings:positions,
  preferences:{displayName:profile.name,riskLevel:['CONSERVATIVE','MODERATE','AGGRESSIVE'][i],capital:['200000','3500000','500000'][i]},paper,virtual,rules};
}
