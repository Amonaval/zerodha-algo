import { recordedCost } from './scopedHoldings';
test('acquisition cost rounds once without floating point or false market value',()=>{
  expect(recordedCost([{quantity:'3',avgPrice:'100.25'}])).toBe('300.75');
  expect(recordedCost([{quantity:'0.1234',avgPrice:'0.1234'},{quantity:'0.1234',avgPrice:'0.1234'}])).toBe('0.03');
  expect(recordedCost([])).toBe('0.00');
});
