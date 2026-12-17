'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createRuntimeControls}=require('../config/runtime-controls');
test('founder controls are allowlisted, revision checked, persistent and never expose secrets',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'es-controls-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
 const options={file:path.join(dir,'controls.json'),env:{EQUITYSAAR_ADMIN_UUID:owner,HOSTED_KITE_API_SECRET:'secret-not-visible'}};
 const service=createRuntimeControls(options),before=service.read(owner);
 assert.equal(service.canRead(other),false);assert.throws(()=>service.read(other),/admin_forbidden/);
 assert.throws(()=>service.update(other,{revision:before.revision,flags:before.flags}),/admin_forbidden/);
 assert.throws(()=>service.update(owner,{revision:before.revision,flags:{...before.flags,HOSTED_KITE_API_SECRET:'bad'}}),/invalid_input/);
 assert.ok(!JSON.stringify(before).includes('secret-not-visible'));
 service.update(owner,{revision:before.revision,flags:{...before.flags,diagnostics:true,dailyResearch:false}});
 assert.equal(service.enabled('dailyResearch'),false);
 assert.throws(()=>service.update(owner,{revision:before.revision,flags:before.flags}),/conflict/);
 assert.equal(createRuntimeControls(options).enabled('diagnostics'),true);
 assert.equal(createRuntimeControls({env:{EQUITYSAAR_ADMIN_UUID:owner,NODE_ENV:'production'}}),null);
});
