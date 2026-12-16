import { parsePortable,validatePortable } from './browserWorkspace';
const base={version:1,name:'Family',watchlist:[{symbol:'INFY'}],holdings:[{symbol:'TCS',quantity:'3',avgPrice:'100.25'}]};
test('portable contract exact, credential-free and decimal preserving',()=>{
  expect(parsePortable(JSON.stringify(base))).toEqual(base);
  for(const bad of [{...base,token:'secret'},{...base,version:2},{...base,watchlist:[{symbol:'INFY'},{symbol:'INFY'}]},{...base,holdings:[{symbol:'TCS',quantity:3,avgPrice:'100.25'}]},{...base,holdings:[{symbol:'TCS',quantity:'3',avgPrice:'-1'}]}])expect(()=>validatePortable(bad)).toThrow();
  expect(()=>parsePortable(' '.repeat(128*1024+1))).toThrow();
});

test('version two backup round trips profile and paper records; rejects extra fields',()=>{
  const value={...base,version:2,preferences:{displayName:'Family',riskLevel:'MODERATE',capital:'10000'},paper:[{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',symbol:'INFY',quantity:'3',entryPrice:'100.25',exitPrice:'110.25',openedAt:'2026-12-16T00:00:00.000Z',closedAt:'2026-12-16T01:00:00.000Z'}]};
  expect(parsePortable(JSON.stringify(value))).toEqual(value);
  expect(()=>validatePortable({...value,paper:[{...value.paper[0],token:'private'}]})).toThrow();
  expect(()=>validatePortable({...value,paper:[{...value.paper[0],closedAt:null}]})).toThrow();
});
