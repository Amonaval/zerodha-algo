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

module.exports = { PROFILES_DIR, tradesFile, holdingsFile, profileFile };
