import { accountToday } from './accountWatchlist';
test('unavailable comparisons never imply no change or complete coverage',()=>{
  expect(accountToday({symbols:['INFY','TCS']})).toMatchObject({watchlistCount:2,pending:['INFY','TCS'],unchanged:[],needAttention:[],complete:false,comparisonUnavailable:true,marketAvailable:false});
});
