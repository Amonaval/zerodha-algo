'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv, previewCsv } = require('../workspace/csv');
test('BOM, CRLF and quoted canonical fields retain decimal strings exactly', () => {
  const csv = '\uFEFFsymbol,quantity,avgPrice\r\n"INFY","7.0000","1234.5000"\r\nTCS,2,100\r\n';
  const p = parseCsv(csv);
  assert.deepEqual(p.rows,[{symbol:'INFY',quantity:'7.0000',avgPrice:'1234.5000',rowNumber:2},{symbol:'TCS',quantity:'2',avgPrice:'100',rowNumber:3}]);
  assert.equal(p.issues.length,0);
  assert.match(p.digest,/^[a-f0-9]{64}$/);
});
test('invalid and duplicate rows are visible; no coercion or silent dedup',()=>{
  const p=parseCsv('symbol,quantity,avgPrice\nINFY,1,1\nINFY,2,2\nTCS,1e3,0\n=cmd,1,1\nWIPRO,1,1,extra');
  assert.deepEqual(p.issues.map(x=>x.code),['duplicate_symbol','invalid_decimal','invalid_symbol','invalid_csv']);
  assert.equal(p.rows.length,1);
  for (const csv of ['symbol,qty,price\nINFY,1,1','symbol,quantity,avgPrice','x'.repeat(48001)]) assert.throws(()=>parseCsv(csv),/invalid_csv/);
});
test('preview rejects collisions with stored holdings and does not write',async()=>{
  const repo={read:async()=>({holdings:[{symbol:'INFY'}]}),addHoldings:()=>assert.fail('preview must not write')};
  const p=await previewCsv(repo,'symbol,quantity,avgPrice\nINFY,1,10\nTCS,2,100');
  assert.equal(p.canImport,false);
  assert.deepEqual(p.issues,[{rowNumber:2,code:'already_exists'}]);
});
