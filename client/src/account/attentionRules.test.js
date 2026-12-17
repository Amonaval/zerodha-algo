import {describe,it,expect} from 'vitest';
import {buildAttention} from './attentionRules.js';
const row=(symbol,close,previous,volume,averageVolume20,owned=true)=>({symbol,close:BigInt(close),previous:BigInt(previous),changePct:(close-previous)/previous*100,volume,averageVolume20,owned});
describe('descriptive material observations',()=>{
 it('uses exact thresholds and prioritizes dual observations, then owned stocks',()=>{
   const p={available:true,total:4,covered:4,rows:[row('A',103,100,10,10),row('B',102,100,20,10,false),row('C',97,100,20,10),row('D',102,100,19,10)]};
   const a=buildAttention(p);
   expect(a.items.map(x=>x.symbol)).toEqual(['C','A','B']);
   expect(a.complete).toBe(true);
 });
 it('does not round into a threshold or claim full coverage with missing baselines',()=>{
   const a=buildAttention({available:true,total:2,covered:1,rows:[row('A',10299,10000,null,null)]});
   expect(a.items).toHaveLength(0);expect(a.complete).toBe(false);expect(a.volumeCovered).toBe(0);
 });
});

it('prioritizes actual rupee impact among owned threshold crossings',()=>{
 const pulse={available:true,total:3,covered:3,rows:[row('A',103,100,20,10),row('B',105,100,10,10),row('C',130,100,20,10,false)],contributions:[{symbol:'A',change:3n},{symbol:'B',change:-100n}]};
 expect(buildAttention(pulse).items.map(x=>x.symbol)).toEqual(['B','A','C']);
 expect(buildAttention(pulse).items[0].impact).toBe(-100n);
});

it('evaluates volume even when a price comparison is unavailable',()=>{
 const a=buildAttention({available:true,total:1,covered:0,rows:[],volumeRows:[{symbol:'INFY',close:120n,previous:null,changePct:null,volume:300,averageVolume20:100}]});
 expect(a.volumeCovered).toBe(1);expect(a.items[0].volumeMove).toBe(true);expect(a.items[0].priceMove).toBe(false);expect(a.complete).toBe(false);
});
