import { paperRealized,paperReview,filterPaper,paperReviewCsv ,paperDailyOutcomes} from './scopedPersonal';
test('manual paper P&L exact, excludes open trades and preserves losses',()=>{
  expect(paperRealized([{quantity:'3',entryPrice:'100.25',exitPrice:'110.25',closedAt:'date'},{quantity:'100',entryPrice:'100',exitPrice:null,closedAt:null}])).toBe('30.00');
  expect(paperRealized([{quantity:'3',entryPrice:'110.25',exitPrice:'100.25',closedAt:'date'}])).toBe('-30.00');
  expect(paperRealized([])).toBe('0.00');
});

test('paper review uses exact sign before rounding and distinguishes flat and open',()=>{
  const base={symbol:'INFY',quantity:'1',entryPrice:'100.0000',exitPrice:'100.0001',openedAt:'2026-12-01T00:00:00.000Z',closedAt:'2026-12-02T00:00:00.000Z'};
  const rows=[{...base,id:'1'},{...base,id:'2',symbol:'TCS',exitPrice:'99.9999'},{...base,id:'3',exitPrice:'100'},{...base,id:'4',closedAt:null,exitPrice:null}];
  expect(paperReview(rows)).toEqual({wins:1,losses:1,flat:1,open:1,completed:3,winRate:33,grossProfit:'0.00'});
  expect(filterPaper(rows,{status:'loss'}).map(r=>r.id)).toEqual(['2']);
  expect(filterPaper(rows,{symbol:'INFY',status:'open'}).map(r=>r.id)).toEqual(['4']);
  expect(filterPaper(rows,{from:'2026-12-02'})).toEqual([]);
  expect(filterPaper(rows,{from:'2026-12-02',to:'2026-12-01'})).toEqual([]);
  expect(paperReview([]).winRate).toBeNull();
  expect(paperReviewCsv([{...base,id:'5',symbol:'=BAD',entryPrice:'110',exitPrice:'100'}])).toContain('"\'=BAD"');
  expect(paperReviewCsv([{...base,id:'5',entryPrice:'110',exitPrice:'100'}])).toContain(',-10.00');
});

test('daily paper outcomes group by close UTC date before rounding and omit open trades',()=>{
  const base={quantity:'1',entryPrice:'100',exitPrice:'100.004',openedAt:'2026-12-01T00:00:00.000Z',closedAt:'2026-12-02T00:00:00.000Z'};
  const rows=[base,{...base,closedAt:'2026-12-02T10:00:00.000Z'},{...base,closedAt:null,exitPrice:null},{...base,closedAt:'2026-12-03T00:00:00.000Z',exitPrice:'90'}];
  expect(paperDailyOutcomes(rows)).toEqual([{date:'2026-12-02',profit:'0.01',chartValue:0.01},{date:'2026-12-03',profit:'-10.00',chartValue:-10}]);
});
