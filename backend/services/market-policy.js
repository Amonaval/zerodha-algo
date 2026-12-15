const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '../../data/market-policy.json');
const defaults = { radar: false, alerts: false, intervalSeconds: 60 };
const intervals = [30, 60, 300];
function validate(v) {
  if (!v || typeof v.radar !== 'boolean' || typeof v.alerts !== 'boolean' || !intervals.includes(v.intervalSeconds)) throw new Error('Invalid market policy');
  return { radar: v.radar, alerts: v.alerts, intervalSeconds: v.intervalSeconds };
}
let policy = defaults;
try { policy = validate(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (_) { /* safe default */ }
function update(v) {
  const next = validate(v);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(next, null, 2), { mode: 0o600 });
  fs.renameSync(file + '.tmp', file);
  policy = next;
  return get();
}
function get() { return { ...policy }; }
function marketOpen(now = new Date()) {
  const ist = new Date(now.getTime() + 19800000);
  const minute = ist.getUTCHours()*60 + ist.getUTCMinutes();
  return ist.getUTCDay() >= 1 && ist.getUTCDay() <= 5 && minute >= 555 && minute < 930;
}
module.exports = { get, update, marketOpen };
