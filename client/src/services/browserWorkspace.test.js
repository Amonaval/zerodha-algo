import { parsePortable,validatePortable } from './browserWorkspace';
const base={version:1,name:'Family',watchlist:[{symbol:'INFY'}],holdings:[{symbol:'TCS',quantity:'3',avgPrice:'100.25'}]};
test('portable contract exact, credential-free and decimal preserving',()=>{
  expect(parsePortable(JSON.stringify(base))).toEqual(base);
  for(const bad of [{...base,token:'secret'},{...base,version:2},{...base,watchlist:[{symbol:'INFY'},{symbol:'INFY'}]},{...base,holdings:[{symbol:'TCS',quantity:3,avgPrice:'100.25'}]},{...base,holdings:[{symbol:'TCS',quantity:'3',avgPrice:'-1'}]}])expect(()=>validatePortable(bad)).toThrow();
  expect(()=>parsePortable(' '.repeat(128*1024+1))).toThrow();
});
