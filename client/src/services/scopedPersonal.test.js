import { paperRealized } from './scopedPersonal';
test('manual paper P&L exact, excludes open trades and preserves losses',()=>{
  expect(paperRealized([{quantity:'3',entryPrice:'100.25',exitPrice:'110.25',closedAt:'date'},{quantity:'100',entryPrice:'100',exitPrice:null,closedAt:null}])).toBe('30.00');
  expect(paperRealized([{quantity:'3',entryPrice:'110.25',exitPrice:'100.25',closedAt:'date'}])).toBe('-30.00');
  expect(paperRealized([])).toBe('0.00');
});
