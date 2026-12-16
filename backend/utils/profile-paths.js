/**
 * Mode-aware profile data files. Demo mode reads/writes *.demo.json so sample data
 * can never appear in live mode (and live data never mixes into the demo).
 */
const path = require('path');
const { isDemoMode } = require('../config/kite.config');

const PROFILES_DIR = path.join(__dirname, '../../profiles');
const suffix = () => (isDemoMode() ? '.demo.json' : '.json');

const profileFile = (name, base) => path.join(PROFILES_DIR, name, `${base}${suffix()}`);
const tradesFile = (name) => profileFile(name, 'trades');
const holdingsFile = (name) => profileFile(name, 'holdings');

// Existing unsuffixed watchlists remain readable until a deliberate edit.
// Newly created demo lists never populate the real file.
function watchlistFile(name, write=false){
  const file=profileFile(name,'watchlists');
  if(write||!isDemoMode()||require('fs').existsSync(file))return file;
  return path.join(PROFILES_DIR,name,'watchlists.json');
}

module.exports = { PROFILES_DIR, watchlistFile, tradesFile, holdingsFile, profileFile };
