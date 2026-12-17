import {accountApi} from '../account/api';
import {watchEvidence,readScopedResearch,scopedResearchModel,scanObservations,filterObservedStocks,sectorObservations} from './scopedResearch';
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

test('filter uses exact close bounds, excludes unowned and counts unavailable volume separately',()=>{
  const model=scopedResearchModel({holdings,watchlist,market});
  const criteria={symbol:'',priceMin:'103',priceMax:'',volumeMin:''};
  expect(filterObservedStocks(model,criteria).rows.map(row=>row.symbol)).toEqual(['INFY']);
  expect(filterObservedStocks(model,criteria).evaluated).toBe(2);
  expect(filterObservedStocks(model,{...criteria,priceMin:'',volumeMin:'200'}).rows.map(row=>row.symbol)).toEqual(['INFY']);
  expect(filterObservedStocks(model,{...criteria,symbol:'UNOWNED'}).total).toBe(0);
  expect(()=>filterObservedStocks(model,{...criteria,priceMax:'102'})).toThrow();
  const missing=scopedResearchModel({holdings,watchlist,market:{...market,stocks:[...market.stocks,{symbol:'WIPRO',close:'100',previousClose:null,comparable:false}]}});
  expect(filterObservedStocks(missing,{...criteria,priceMin:''}).evaluated).toBe(3);
  expect(filterObservedStocks(missing,{...criteria,priceMin:'',volumeMin:'0'}).evaluated).toBe(2);
  expect(filterObservedStocks(scopedResearchModel({holdings,watchlist,market:{...market,stale:true}}),criteria).evaluated).toBe(0);
});

test('sector index coverage is shared, exact, and excludes stale or invalid comparisons',()=>{
 const sectors=[{symbol:'NIFTYIT',close:'104',previousClose:'100',comparable:true},{symbol:'NIFTYBANK',close:'98',previousClose:'100',comparable:true},{symbol:'NIFTYAUTO',close:'100',previousClose:null,comparable:false}];
 const data={...market,sectors};
 expect(sectorObservations(data)).toEqual({rows:[{symbol:'NIFTYIT',label:'IT',change:4},{symbol:'NIFTYBANK',label:'Bank',change:-2},{symbol:'NIFTYAUTO',label:'Auto',change:null}],covered:2,total:3});
 expect(sectorObservations({...data,stale:true})).toEqual({rows:[],covered:0,total:0});
 expect(sectorObservations(market).rows).toEqual([]);
 expect(()=>sectorObservations({...data,sectors:[sectors[0],sectors[0]]})).toThrow();
 expect(()=>sectorObservations({...data,sectors:[{...sectors[0],symbol:'INFY'}]})).toThrow();
});

test('supplied stock discovery stays separate from private counts and reports missing indicators',()=>{
 const universe=market.stocks.map(row=>row.symbol==='UNOWNED'?{...row,evidence:{technicals:{rsi:64}}}:row);
 const model={...scopedResearchModel({holdings,watchlist,market}),universe};
 const form={all:true,symbol:'',priceMin:'',priceMax:'',volumeMin:'',rsiMin:'60'};
 const result=filterObservedStocks(model,form);
 expect(result.evaluated).toBe(1);
 expect(result.rows[0]).toMatchObject({symbol:'UNOWNED',discovery:true,changePct:50});
 expect(model.brief.uniqueCount).toBe(3);
 expect(()=>filterObservedStocks(model,{...form,rsiMax:'30'})).toThrow();
});

test.each(['shared','personal'])('broker research respects %s access, saved priority and request bounds',async access=>{
  const workspace=vi.spyOn(accountApi,'workspace').mockResolvedValue({holdings,watchlist});
  const fetcher=vi.fn(async()=>({ok:true,json:async()=>null,headers:{get:()=>access}}));
  vi.stubGlobal('fetch',fetcher);
  try{
    const symbols=Array.from({length:125},(_,i)=>'A'+i);
    const model=await readScopedResearch({mode:'account',subject:'private'},['INFY',...symbols]);
    const [path,request]=fetcher.mock.calls[1];
    expect(request.credentials).toBe('omit');
    const requested=new URL(path,'http://localhost').searchParams.get('symbols').split(',');
    expect(requested).toEqual(['INFY','TCS','WIPRO',...(access==='personal'?symbols.slice(0,122):[])].sort());
    expect(model.brief.uniqueCount).toBe(3);
    if(access==='personal')expect(watchEvidence(model,{symbol:'A124'}).status).toBe('capacity');
  }finally{workspace.mockRestore();vi.unstubAllGlobals();}
});

test('raw moves are labeled and historical marks never produce a day change',()=>{
  const stock={symbol:'CMSINFO',close:'408.75',observedPreviousClose:'400',comparable:false};
  const evidence=stale=>watchEvidence({market:{...market,synthetic:false,stale,stocks:[stock]}},{symbol:'CMSINFO'});
  expect(evidence(false)).toMatchObject({observed:true,changePct:2.19});
  expect(evidence(true)).toMatchObject({observed:false,changePct:null,status:'failed'});
});

test('empty personal research does not request an empty symbols endpoint',async()=>{
  const workspace=vi.spyOn(accountApi,'workspace').mockResolvedValue({holdings:[],watchlist:[]});
  const fetcher=vi.fn(async()=>({ok:true,json:async()=>null,headers:{get:()=> 'personal'}}));
  vi.stubGlobal('fetch',fetcher);
  try{
    const result=await readScopedResearch({mode:'account',subject:'fixture'});
    expect(result.brief.uniqueCount).toBe(0);
    expect(fetcher).toHaveBeenCalledTimes(1);
  }finally{workspace.mockRestore();vi.unstubAllGlobals();}
});

test('pending ownership keeps the scan partial even with every represented close',()=>{
  const model=scopedResearchModel({holdings,watchlist:[],market},{complete:false});
  expect(scanObservations(model,'price')).toMatchObject({evaluated:1,total:1,complete:false});
});

test('ambiguous and missing closes cannot become a stock price or daily move',()=>{
  for(const stocks of [[market.stocks[0],market.stocks[0]],[{symbol:'INFY',close:null}]]){
    const item=watchEvidence({market:{...market,stocks}},{symbol:'INFY'});
    expect(item.pending).toBe(true);
    expect(item.price).toBeUndefined();
  }
});
