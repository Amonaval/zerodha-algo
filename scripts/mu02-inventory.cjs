'use strict';
const { inventoryOfflineProfiles } = require('../backend/migration/inventory');
if (process.argv.length !== 4 || process.argv[2] !== '--offline-copy') {
  console.error('Usage: node scripts/mu02-inventory.cjs --offline-copy /absolute/path/to/copied-profiles');
  process.exitCode = 2;
} else {
  try {
    const report = inventoryOfflineProfiles(process.argv[3]);
    console.log(JSON.stringify(report, null, 2));
    // Always requires reconciliation: this command cannot authorize an import.
    const issues = report.skippedRootEntries || report.profiles.length === 0 ||
      report.profiles.some(p => p.unknownFiles || p.unsafeEntries || p.files.some(f => !['absent', 'inventoried'].includes(f.status)));
    if (issues) process.exitCode = 1;
  } catch {
    console.error('Inventory refused or failed. Use an explicit, readable offline copy outside the repository and live persistence directories.');
    process.exitCode = 2;
  }
}
