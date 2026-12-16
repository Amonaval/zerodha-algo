'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {mkdtempSync,mkdirSync,writeFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
test('module path guard rejects case/extension conflicts including test files',async()=>{
  const {conflictingModulePaths,assertPortableModules}=await import('../../client/scripts/module-paths.mjs');
  assert.deepEqual(conflictingModulePaths(['account/TodayBrief.jsx','account/todayBrief.js','account/TodayBrief.test.jsx','account/todayBrief.test.js','other/todayBrief.js']),[['account/TodayBrief.jsx','account/todayBrief.js'],['account/TodayBrief.test.jsx','account/todayBrief.test.js']]);
  assert.deepEqual(conflictingModulePaths(['account/TodayBrief.jsx','account/todayBriefModel.js']),[]);
  const dir=mkdtempSync(join(tmpdir(),'es-module-'));
  try{
    mkdirSync(join(dir,'account'));
    writeFileSync(join(dir,'account','PortfolioSummary.jsx'),'');
    writeFileSync(join(dir,'account','portfolioSummary.js'),'');
    assert.throws(()=>assertPortableModules(dir),/Ambiguous cross-platform module paths/);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
