import {reviewDepthSnapshot} from './scopedRadar';
const csv='symbol,buyQty,sellQty\nINFY,65,35\nTCS,66,34\nWIPRO,0,0\nOTHER,100,0';
test('strict imbalance threshold excludes equality, missing depth and unsaved instruments',()=>{
  expect(reviewDepthSnapshot({csv,universe:['INFY','TCS','WIPRO','ABB'],threshold:30})).toEqual({rows:[{symbol:'TCS',buy:'66',sell:'34',pct:32}],covered:2,total:4});
});
test('rejects malformed duplicate or negative quantities and invalid bounds',()=>{
  const input={csv,universe:['INFY'],threshold:30};
  expect(()=>reviewDepthSnapshot({...input,csv:csv+'\nINFY,100,0'})).toThrow();
  expect(()=>reviewDepthSnapshot({...input,csv:csv.replace('65,35','-1,35')})).toThrow();
  expect(()=>reviewDepthSnapshot({...input,threshold:71})).toThrow();
});
