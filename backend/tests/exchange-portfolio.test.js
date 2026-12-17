const {test}=require('node:test');
const assert=require('node:assert/strict');

test('exchange-aware valuation keeps legacy NSE marks and rejects unrelated exchange prices',async()=>{
  const {summarizePortfolio,summarizeValuation,analyzePortfolio}=await import('../utils/portfolio-model.mjs');
  const nse={symbol:'INFY',quantity:'3',avgPrice:'100.25',source:'manual'};
  const bse={...nse,exchange:'BSE',quantity:'2',source:'broker'};
  const market={stale:false,stocks:[{symbol:'INFY',close:'1200'}]};
  const cost=summarizePortfolio([nse,bse],[{symbol:'INFY'}]);
  assert.equal(cost.total,50125000000n);
  assert.equal(cost.rows.find(row=>row.exchange==='BSE').tracked,false);
  const partial=summarizeValuation([nse,bse],[],market);
  assert.equal(partial.covered,1);
  assert.equal(partial.coveredValue,360000000000n);
  assert.equal(partial.value,null);
  assert.equal(partial.profit,null);
  const analysis=analyzePortfolio([nse,bse],market);
  assert.equal(analysis.holdings[1].currentPrice,null);
  assert.equal(analysis.summary.portfolioValue,null);
  assert.equal(analysis.sectors.length,0);
  const full=summarizeValuation([nse,bse],[],{...market,stocks:[...market.stocks,{symbol:'INFY',exchange:'BSE',close:'1100'}]});
  assert.equal(full.value,580000000000n);
  assert.equal(full.profit,529875000000n);
  assert.equal(summarizeValuation([nse],[],market).profit,329925000000n);
});

test('duplicate instruments, ISINs and marks fail closed',async()=>{
  const {summarizePortfolio,summarizeValuation,analyzePortfolio}=await import('../utils/portfolio-model.mjs');
  const a={symbol:'INFY',quantity:'3',avgPrice:'100.25',isin:'INE009A01021'};
  const b={...a,exchange:'BSE'};
  assert.equal(summarizePortfolio([a,b],[]).available,false);
  assert.equal(summarizePortfolio([a,{...a,exchange:'NSE'}],[]).available,false);
  const market={stale:false,stocks:[{symbol:'INFY',close:'1200'},{symbol:'INFY',exchange:'NSE',close:'1300'}]};
  assert.equal(summarizeValuation([a],[],market).value,null);
  assert.equal(analyzePortfolio([a],market).holdings[0].currentPrice,null);
});
