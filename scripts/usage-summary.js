// Usage summary: node scripts/usage-summary.js
// Per profile: first day, days active, D1/D7 return, watchlist size, event counts.
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '../profiles');
const day = ts => ts.slice(0, 10);
const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const rows = [];

for (const name of fs.readdirSync(dir)) {
  const f = path.join(dir, name, 'usage.jsonl');
  if (!fs.existsSync(f)) continue;
  const ev = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean)
    .map(l => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean);
  if (!ev.length) continue;
  const days = [...new Set(ev.map(e => day(e.ts)))].sort();
  const first = days[0];
  const counts = {};
  ev.forEach(e => { counts[e.event] = (counts[e.event] || 0) + 1; });
  let watchlist = 0;
  try { watchlist = JSON.parse(fs.readFileSync(path.join(dir, name, 'watchlists.json'), 'utf8')).default.length; } catch (_) {}
  rows.push({
    name, first, daysActive: days.length,
    D1: days.includes(addDays(first, 1)),
    D7: days.some(d => d >= addDays(first, 7)),
    watchlist, counts: JSON.stringify(counts),
  });
}

console.table(rows);
const n = rows.length || 1;
console.log(`Users: ${rows.length} | D1 return: ${rows.filter(r => r.D1).length}/${rows.length} | D7 return: ${rows.filter(r => r.D7).length}/${rows.length} | avg watchlist: ${(rows.reduce((a, r) => a + r.watchlist, 0) / n).toFixed(1)}`);
