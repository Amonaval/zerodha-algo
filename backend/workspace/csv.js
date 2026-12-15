'use strict';
const { createHash } = require('node:crypto');
const { holding, fail, MAX_HOLDINGS } = require('./contract');
const MAX_BYTES = 48000;

// Deliberately small CSV dialect: comma separator, CRLF/LF, UTF-8 BOM,
// quoted cells with escaped quotes. Embedded newlines are rejected because
// the three supported fields never legitimately contain them.
function splitLine(line) {
  const cells = [];
  let value = '', quoted = false, closed = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { value += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else value += c;
    } else if (c === ',') {
      cells.push(value.trim()); value = ''; closed = false;
    } else if (c === '"' && !value && !closed) quoted = true;
    else {
      if (closed || c === '"') throw fail('invalid_csv');
      value += c;
    }
  }
  if (quoted) throw fail('invalid_csv');
  cells.push(value.trim());
  return cells;
}
function parseCsv(csv) {
  if (typeof csv !== 'string' || !csv || Buffer.byteLength(csv, 'utf8') > MAX_BYTES || csv.includes('\0')) throw fail('invalid_csv');
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  const headers = splitLine(lines[0]);
  if (lines.length < 2 || lines.length > MAX_HOLDINGS + 1 || headers.length !== 3 ||
      headers[0] !== 'symbol' || headers[1] !== 'quantity' || headers[2] !== 'avgPrice') throw fail('invalid_csv');
  const rows = [], issues = [], seen = new Set();
  for (let i = 1; i < lines.length; i++) {
    try {
      const cells = splitLine(lines[i]);
      if (cells.length !== 3) throw fail('invalid_csv');
      const row = holding({ symbol: cells[0], quantity: cells[1], avgPrice: cells[2] });
      if (seen.has(row.symbol)) throw fail('duplicate_symbol');
      seen.add(row.symbol);
      rows.push({ ...row, rowNumber: i + 1 });
    } catch (error) {
      issues.push({ rowNumber: i + 1, code: ['invalid_symbol','invalid_decimal','duplicate_symbol'].includes(error.code) ? error.code : 'invalid_csv' });
    }
  }
  return { rows, issues, digest: createHash('sha256').update(csv, 'utf8').digest('hex') };
}
async function previewCsv(repo,csv) {
  const preview = parseCsv(csv);
  const { holdings } = await repo.read();
  for (const row of preview.rows) {
    if (holdings.some(old => old.symbol === row.symbol)) preview.issues.push({ rowNumber: row.rowNumber, code:'already_exists' });
  }
  if (holdings.length + preview.rows.length > MAX_HOLDINGS) preview.issues.push({ rowNumber: 0, code:'capacity' });
  return { ...preview, canImport: preview.rows.length > 0 && preview.issues.length === 0 };
}
module.exports = { parseCsv, previewCsv };
