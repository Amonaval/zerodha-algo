'use strict';
const {createHash}=require('node:crypto');
const {parseRows,checkRows}=require('./csv-rows.mjs');
function parseCsv(csv) {
  return {...parseRows(csv),digest:createHash('sha256').update(csv,'utf8').digest('hex')};
}
async function previewCsv(repo,csv){
  const preview=parseCsv(csv);
  return checkRows(preview,(await repo.read()).holdings);
}
module.exports={parseCsv,previewCsv};
