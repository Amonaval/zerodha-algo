'use strict';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SYMBOL = /^[A-Z0-9&-]{1,20}$/;
const DECIMAL = /^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/;
const MAX_HOLDINGS = 100;
const MAX_WATCHLIST = 25;
function fail(code, status = 400) { return Object.assign(new Error(code), { code, status }); }
function exactObject(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(k => !keys.includes(k))) throw fail('invalid_input');
}
function symbol(value) {
  if (typeof value !== 'string' || !SYMBOL.test(value)) throw fail('invalid_symbol');
  return value;
}
function decimal(value) {
  // Require decimal strings at input; no coercion, rounding or scientific notation.
  if (typeof value !== 'string' || !DECIMAL.test(value) || Number(value) <= 0 || Number(value) > 100000000) throw fail('invalid_decimal');
  return value;
}
function revision(value) {
  if (typeof value !== 'string' || !UUID.test(value)) throw fail('invalid_revision');
  return value.toLowerCase();
}
function holding(value) {
  exactObject(value, ['symbol', 'quantity', 'avgPrice']);
  return { symbol: symbol(value.symbol), quantity: decimal(value.quantity), avgPrice: decimal(value.avgPrice) };
}
function holdings(value) {
  if (!Array.isArray(value) || !value.length || value.length > MAX_HOLDINGS) throw fail('invalid_rows');
  const rows = value.map(holding);
  if (new Set(rows.map(x => x.symbol)).size !== rows.length) throw fail('duplicate_symbol');
  return rows;
}
module.exports = { UUID, MAX_HOLDINGS, MAX_WATCHLIST, fail, exactObject, symbol, decimal, revision, holding, holdings };
