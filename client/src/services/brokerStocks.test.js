import {renderHook,act} from '@testing-library/react';
import {useBrokerReport} from './brokerStocks';
import {createPrivateScope,clearPrivateScope} from './privateQuery';
import {brokerResearchSymbols,showBrokerStocks,brokerStockRows,validateBrokerStocks,missingBrokerRows,markBrokerRefresh,forgetBrokerStocks,replaceReviewedBrokerStocks,brokerConnectionActive,stockSourceRows} from './brokerStocks';
const stock={symbol:'INFY',exchange:'NSE',quantity:3,t1Quantity:0,averagePrice:100.25};
const report={holdings:[stock],connectedAt:1,expiresAt:Date.now()+60000,synthetic:false};
test('broker review is private, repeatable and bound to the current connection',()=>{
  const a=createPrivateScope('a','account'),b=createPrivateScope('b','account');
  const status={...report,available:true,state:'connected'};
  showBrokerStocks(a,report);
  showBrokerStocks(a,report);
  expect(validateBrokerStocks(a,status).rows).toHaveLength(1);
  expect(validateBrokerStocks(b,status)).toBeNull();
  expect(validateBrokerStocks(a,{...status,connectedAt:2})).toBeNull();
  expect(validateBrokerStocks(a,{...status,state:'disconnected'})).toBeNull();
  expect(validateBrokerStocks(a,{...status,expiresAt:0})).toBeNull();
  expect(()=>showBrokerStocks(a,{...report,synthetic:true})).toThrow();
  expect(()=>showBrokerStocks(createPrivateScope('sample','browser'),report)).toThrow();
  clearPrivateScope(a);
  expect(validateBrokerStocks(a,status)).toBeNull();
  expect(()=>showBrokerStocks(a,report)).toThrow();
});
test('My Stocks preserves follow membership, flags unresolved lines and never borrows NSE evidence for BSE',()=>{
  const saved=[{symbol:'INFY',tracked:true,owned:true}];
  const scope=createPrivateScope('a','account');
  showBrokerStocks(scope,{...report,holdings:[stock,{...stock,exchange:'BSE'},{...stock,symbol:'ITC',t1Quantity:1}]});
  const rows=brokerStockRows(saved,scope.brokerStocks.rows);
  expect(rows).toHaveLength(3);
  expect(rows[0]).toMatchObject({...saved[0],broker:{quantity:3}});
  expect(rows[1]).toMatchObject({symbol:'BSE:INFY',pending:true});
  expect(rows[2].broker.reviewReason).toMatch(/Settlement/);
  expect(saved[0].broker).toBeUndefined();
  expect(brokerStockRows([], [stock,stock])).toHaveLength(2);
});

test('only exact valid NSE identifiers enter research regardless of settlement status',()=>{
  expect(brokerResearchSymbols([stock,stock,{...stock,symbol:'CMSINFO',t1Quantity:1},
    {...stock,symbol:'ONLYBSE',exchange:'BSE'},{...stock,symbol:'INFY.NS'},
    {...stock,symbol:'M&M'},{...stock,symbol:null}])).toEqual(['CMSINFO','INFY','M&M']);
});

test('reviewed BSE ownership remains a single exchange-specific research row',()=>{
  const saved=[{symbol:'BSE:INFY',owned:true,tracked:false,source:'broker'}];
  const rows=brokerStockRows(saved,[{...stock,exchange:'BSE'}]);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({symbol:'BSE:INFY',owned:true,pending:true,brokerOnly:true});
});

test('failed and incomplete refreshes do not silently replace reviewed ownership',()=>{
  const scope=createPrivateScope('a','account');
  showBrokerStocks(scope,report);
  const reviewed=scope.brokerStocks;
  reviewed.decisions={unchanged:'same'};
  markBrokerRefresh(scope);
  expect(scope.brokerStocks).toBe(reviewed);
  expect(scope.brokerIssue).toBe(true);
  expect(()=>showBrokerStocks(scope,{...report,holdings:[]})).toThrow();
  const changed={...report,holdings:[{...stock,symbol:'TCS'}]};
  expect(missingBrokerRows(scope,changed)).toHaveLength(1);
  expect(()=>showBrokerStocks(scope,changed)).toThrow();
  expect(scope.brokerStocks).toBe(reviewed);
  showBrokerStocks(scope,report);
  expect(scope.brokerStocks.decisions).toEqual({unchanged:'same'});
  expect(scope.brokerIssue).toBe(false);
  showBrokerStocks(scope,changed,{confirmMissing:true});
  expect(scope.brokerStocks.rows[0].symbol).toBe('TCS');
  forgetBrokerStocks(scope);
  expect(scope.brokerStocks).toBeUndefined();
});

test('refresh is scoped to a previously reviewed connection and must not accept missing rows',()=>{
  const scope=createPrivateScope('a','account');
  showBrokerStocks(scope,report);
  const old=scope.brokerStocks;
  const status={...report,available:true,state:'connected'};
  expect(brokerConnectionActive(scope,status)).toBe(true);
  expect(brokerConnectionActive(scope,{...status,synthetic:true})).toBe(false);
  expect(()=>replaceReviewedBrokerStocks(scope,old,{...report,connectedAt:2})).toThrow();
  expect(()=>replaceReviewedBrokerStocks(scope,old,{...report,holdings:[]})).toThrow();
  const next=replaceReviewedBrokerStocks(scope,old,{...report,holdings:[{...stock,quantity:5}]});
  expect(next.rows[0].quantity).toBe(5);
  expect(next.receivedAt).toBeGreaterThan(old.receivedAt);
  expect(()=>replaceReviewedBrokerStocks(scope,old,report)).toThrow();
  clearPrivateScope(scope);
  expect(()=>replaceReviewedBrokerStocks(scope,next,report)).toThrow();
});

test('manual, broker and watchlist rows remain independent',()=>{
  const manual={symbol:'INFY',source:'manual'},broker={...stock,symbol:'TCS',source:'broker'};
  const ownership={manual:[manual],zerodha:[broker],combined:[manual,broker],overlaps:[],unresolved:[]};
  const follows=[{symbol:'ITC'},{symbol:'INFY'}];
  expect(stockSourceRows(ownership,[broker],follows,'owned')).toEqual([{symbol:'INFY',owned:true,source:'manual',manual:true,manualSymbol:'INFY',ownershipReason:undefined}]);
  expect(stockSourceRows(ownership,[broker],follows,'broker')).toHaveLength(1);
  expect(stockSourceRows(ownership,[broker],follows,'broker')[0].manual).toBe(false);
  expect(stockSourceRows(ownership,[broker],follows,'all').map(row=>row.symbol)).toEqual(['INFY','TCS']);
  expect(stockSourceRows(null,[],follows,'watchlist').map(row=>row.symbol)).toEqual(['ITC','INFY']);
});

test('review replacement and disconnect purge broker-derived research, not ordinary saved research',()=>{
  const scope=createPrivateScope('a','account'),other=createPrivateScope('b','account');
  showBrokerStocks(scope,report);
  const plain=['private','a','account','research-observations',{}];
  const reviewed=['private','a','account','research-observations',{brokerRead:scope.brokerStocks.receivedAt}];
  const otherKey=['private','b','account','research-observations',{brokerRead:scope.brokerStocks.receivedAt}];
  scope.client.setQueryData(plain,{saved:true});
  scope.client.setQueryData(reviewed,{reviewed:true});
  other.client.setQueryData(otherKey,{other:true});
  showBrokerStocks(scope,report);
  expect(scope.client.getQueryData(reviewed)).toBeUndefined();
  expect(scope.client.getQueryData(plain)).toEqual({saved:true});
  const next=['private','a','account','research-observations',{brokerRead:scope.brokerStocks.receivedAt}];
  scope.client.setQueryData(next,{reviewed:true});
  forgetBrokerStocks(scope);
  expect(scope.client.getQueryData(next)).toBeUndefined();
  expect(other.client.getQueryData(otherKey)).toEqual({other:true});
  clearPrivateScope(scope);clearPrivateScope(other);
});

test('Settings hides reports on connection replacement and expiry without navigation',()=>{
  vi.useFakeTimers();
  const status={state:'connected',...report,expiresAt:Date.now()+1000};
  const hook=renderHook(current=>useBrokerReport(current),{initialProps:status});
  try{
    act(()=>hook.result.current[1](status));
    expect(hook.result.current[0]).toBe(status);
    hook.rerender({...status,connectedAt:2});
    expect(hook.result.current[0]).toBeNull();
    act(()=>hook.result.current[1]({...status,connectedAt:2}));
    act(()=>vi.advanceTimersByTime(1001));
    expect(hook.result.current[0]).toBeNull();
  }finally{hook.unmount();vi.useRealTimers();}
});
