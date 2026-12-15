'use strict';
// MU02A: inventory only. No writes, no provider, no legacy services.
// Exact-byte hashes are private reconciliation evidence, not an import plan.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const MAX_FILE = 16 * 1024 * 1024;
const MAX_PROFILES = 1000;
const MAX_ENTRIES = 1000;
const PROFILE = /^[a-z0-9_-]{1,30}$/i;
const SYMBOL = /^[A-Z0-9&-]{1,20}$/;
const files = Object.freeze({
  'watchlists.json': ['watchlist', 'shared'],
  'holdings.json': ['holdings', 'live'],
  'holdings.demo.json': ['holdings', 'demo'],
  'trades.json': ['trades', 'live'],
  'trades.demo.json': ['trades', 'demo'],
  'strategies.json': ['strategies', 'unspecified'],
  'journal.json': ['journal', 'unspecified'],
});
const restricted = new Set(['config.json', 'auth.json', 'usage.jsonl']);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
function checkedDir(dir) {
  const stat = fs.lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink() || fs.realpathSync(dir) !== path.resolve(dir)) {
    throw new Error('Unsafe directory; use a real offline copy.');
  }
}
function inside(root, target) {
  const relative = path.relative(root, target);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}
function inspectFile(file, category, mode) {
  const report = { category, mode, status: 'invalid', count: null, invalidRows: 0, duplicateRows: 0, sha256: null };
  let fd;
  try {
    const st = fs.lstatSync(file);
    if (!st.isFile() || st.isSymbolicLink() || st.nlink !== 1 || st.size > MAX_FILE) {
      return { ...report, status: 'unsafe_file' };
    }
    fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
    const opened = fs.fstatSync(fd);
    if (!opened.isFile() || opened.nlink !== 1 || opened.dev !== st.dev || opened.ino !== st.ino || opened.size > MAX_FILE) {
      return { ...report, status: 'unsafe_file' };
    }
    const bytes = Buffer.alloc(opened.size);
    let offset = 0;
    while (offset < bytes.length) {
      const n = fs.readSync(fd, bytes, offset, bytes.length - offset, offset);
      if (!n) break;
      offset += n;
    }
    const after = fs.fstatSync(fd);
    if (offset !== bytes.length || after.size !== opened.size || after.mtimeMs !== opened.mtimeMs || after.ctimeMs !== opened.ctimeMs) {
      return { ...report, status: 'changed_during_read' };
    }
    report.sha256 = hash(bytes);
    let data;
    try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
    catch { return { ...report, status: 'invalid_json' }; }
    if (category === 'watchlist') {
      // Do not discard named lists silently.
      if (!plain(data) || !Array.isArray(data.default)) return { ...report, status: 'invalid_shape' };
      if (Object.keys(data).some(k => k !== 'default')) return { ...report, status: 'unsupported_lists' };
      data = data.default;
    }
    if (!Array.isArray(data)) return { ...report, status: 'invalid_shape' };
    report.count = data.length;
    const seen = new Set();
    for (const row of data) {
      let key;
      if (category === 'watchlist') {
        if (typeof row !== 'string' || !SYMBOL.test(row)) { report.invalidRows++; continue; }
        key = row;
      } else if (category === 'holdings') {
        if (!plain(row) || typeof row.symbol !== 'string' || !SYMBOL.test(row.symbol) ||
            typeof row.qty !== 'number' || !Number.isFinite(row.qty) || row.qty <= 0 ||
            typeof row.avgPrice !== 'number' || !Number.isFinite(row.avgPrice) || row.avgPrice <= 0) {
          report.invalidRows++; continue;
        }
        key = row.symbol;
      } else {
        // Inventory counts only; ledger/strategy/journal semantic validation
        // and secret/executable-field quarantine are future migration gates.
        if (!plain(row)) { report.invalidRows++; continue; }
        key = typeof row._id === 'string' && row._id ? row._id : undefined;
      }
      if (key !== undefined) {
        if (seen.has(key)) report.duplicateRows++;
        seen.add(key);
      }
    }
    report.status = report.invalidRows || report.duplicateRows ? 'needs_review' : 'inventoried';
    return report;
  } catch {
    return { ...report, status: 'unreadable' };
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}
function inventoryOfflineProfiles(copyDir) {
  if (typeof copyDir !== 'string' || !copyDir) throw new Error('Explicit offline profiles copy required.');
  const root = path.resolve(copyDir);
  checkedDir(root);
  const repo = path.resolve(__dirname, '../..');
  if (inside(repo, root) || inside(root, repo)) throw new Error('Offline copy must be outside the repository.');
  // Refuse known live persistent roots even when passed explicitly.
  if (process.env.PERSIST_DIR) {
    const persist = path.resolve(process.env.PERSIST_DIR);
    if (inside(persist, root) || inside(root, persist)) throw new Error('Offline copy must not be a live persistent directory.');
    if (fs.existsSync(persist)) {
      const real = fs.realpathSync(persist);
      if (inside(real, root) || inside(root, real)) throw new Error('Offline copy must not be a live persistent directory.');
    }
  }
  const entries = fs.readdirSync(root, { withFileTypes: true }).sort((x, y) => x.name < y.name ? -1 : x.name > y.name ? 1 : 0);
  if (entries.length > MAX_PROFILES) throw new Error('Offline copy exceeds inventory limit.');
  const report = { schemaVersion: 1, inventoryOnly: true, importReady: false, profiles: [], skippedRootEntries: 0, reviewRequired: true };
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.isSymbolicLink() || !PROFILE.test(entry.name)) {
      report.skippedRootEntries++; continue;
    }
    const dir = path.join(root, entry.name);
    const profile = { sourceId: 'source-' + (report.profiles.length + 1), files: [], restrictedFiles: 0, unknownFiles: 0, unsafeEntries: 0 };
    report.profiles.push(profile);
    try { checkedDir(dir); } catch { profile.unsafeEntries++; continue; }
    const children = fs.readdirSync(dir, { withFileTypes: true });
    if (children.length > MAX_ENTRIES) { profile.unsafeEntries++; continue; }
    for (const child of children) {
      if (!child.isFile() || child.isSymbolicLink()) { profile.unsafeEntries++; continue; }
      if (restricted.has(child.name)) { profile.restrictedFiles++; continue; }
      if (!Object.hasOwn(files, child.name)) profile.unknownFiles++;
    }
    for (const [name, [category, mode]] of Object.entries(files)) {
      const child = children.find(x => x.name === name);
      if (!child) {
        profile.files.push({ category, mode, status: 'absent', count: null, invalidRows: 0, duplicateRows: 0, sha256: null });
      } else {
        profile.files.push(inspectFile(path.join(dir, name), category, mode));
      }
    }
  }
  return report;
}
module.exports = { inventoryOfflineProfiles };
