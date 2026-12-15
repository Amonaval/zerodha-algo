// Profile-only daily backup; no automatic restore or live database access.
const fs = require('node:fs');
const path = require('node:path');

function backupProfiles(profiles, backups, now = new Date()) {
  const source = fs.realpathSync(profiles);
  const inside = value => !value || (!value.startsWith('..' + path.sep) && value !== '..' && !path.isAbsolute(value));
  function assertDisjoint(root) {
    if (inside(path.relative(source, root)) || inside(path.relative(root, source))) throw new Error('Backup and profile roots must be disjoint');
  }
  assertDisjoint(path.resolve(backups));
  fs.mkdirSync(backups, { recursive: true, mode: 0o700 });
  const root = fs.realpathSync(backups);
  assertDisjoint(root);
  const date = now.toISOString().slice(0, 10); // preserve existing UTC date convention
  const destination = path.join(root, date);
  // Never merge a new copy into an older backup, or overwrite an existing backup.
  if (fs.existsSync(destination)) throw new Error('Daily profile backup already exists');
  const stage = fs.mkdtempSync(path.join(root, '.pending-'));
  try {
    const copy = path.join(stage, 'profiles');
    fs.cpSync(source, copy, { recursive: true, errorOnExist: true, force: false });
    fs.renameSync(copy, destination);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
  // Only completed date-named directories are subject to existing seven-copy retention.
  const dates = fs.readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(entry.name))
    .map(entry => entry.name).sort();
  for (const name of dates.slice(0, -7)) fs.rmSync(path.join(root, name), { recursive: true, force: true });
  return destination;
}
module.exports = { backupProfiles };
