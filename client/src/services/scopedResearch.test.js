import {scopedResearchModel,scanObservations} from './scopedResearch';
const holdings=[{symbol:'INFY',quantity:'2',avgPrice:'100'}];
const watchlist=[{symbol:'INFY'},{symbol:'TCS'},{symbol:'WIPRO'}];
const market={source:'Synthetic fixture',synthetic:true,session:'2026-12-15',previousSession:'2026-12-14',stale:false,indices:[],stocks:[
  {symbol:'INFY',close:'103',previousClose:'100',comparable:true,volume:200,averageVolume20:100},
  {symbol:'TCS',close:'102.9999',previousClose:'100',comparable:true,volume:199,averageVolume20:100},
  {symbol:'UNOWNED',close:'150',previousClose:'100',comparable:true,volume:500,averageVolume20:100}
]};
test('scans only the distinct owned/followed universe with exact rule thresholds and coverage',()=>{
  const model=scopedResearchModel({holdings,watchlist,market});
  const price=scanObservations(model,'price'),volume=scanObservations(model,'volume');
  expect(price.rows.map(row=>row.symbol)).toEqual(['INFY']);
  expect(volume.rows.map(row=>row.symbol)).toEqual(['INFY']);
  expect(price.evaluated).toBe(2);
  expect(volume.evaluated).toBe(2);
  expect(price.total).toBe(3);
  expect(price.complete).toBe(false);
  expect(volume.complete).toBe(false);
});
test('missing or stale observations never claim a complete scan',()=>{
  for(const source of [null,{...market,stale:true}]){
    const model=scopedResearchModel({holdings,watchlist,market:source});
    expect(scanObservations(model,'price')).toEqual({rows:[],evaluated:0,total:3,complete:false});
  }
  expect(()=>scopedResearchModel({holdings:null,watchlist,market})).toThrow();
});
