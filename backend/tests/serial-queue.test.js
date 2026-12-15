const test=require('node:test');const assert=require('node:assert/strict');const {SerialQueue}=require('../utils/serial-queue');
test('same key mutations execute in order; failure does not poison queue',async()=>{
 const q=new SerialQueue(),seen=[];let release;const gate=new Promise(r=>release=r);
 const a=q.run('one',async()=>{seen.push('add');await gate;throw Error('failed');});
 const b=q.run('one',()=>seen.push('remove'));
 await q.run('two',()=>seen.push('other'));assert.deepEqual(seen,['add','other']);release();
 await assert.rejects(a);await b;assert.deepEqual(seen,['add','other','remove']);
});
