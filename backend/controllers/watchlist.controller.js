const fs = require('fs');
const path = require('path');
const snapshotService = require('../services/snapshot.service');

const PROFILES_DIR = path.join(__dirname, '../../profiles');
const NAME_RE = /^[a-z0-9_-]{1,30}$/i;
const SYMBOL_RE = /^[A-Z0-9&-]{1,20}$/;
const MAX_SYMBOLS = 25;

function wlPath(name) { return path.join(PROFILES_DIR, name, 'watchlists.json'); }

function readSymbols(name) {
  try { return JSON.parse(fs.readFileSync(wlPath(name), 'utf8')).default || []; }
  catch (_) { return []; }
}

function writeSymbols(name, symbols) {
  const tmp = `${wlPath(name)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ default: symbols }, null, 2));
  fs.renameSync(tmp, wlPath(name));
}

// Validates :name (blocks path traversal) and that the profile exists.
function profileOr404(req, res) {
  const { name } = req.params;
  if (!NAME_RE.test(name) || !fs.existsSync(path.join(PROFILES_DIR, name))) {
    res.status(404).json({ success: false, error: 'Profile not found' });
    return null;
  }
  return name;
}

function view(name) {
  const symbols = readSymbols(name);
  const snap = snapshotService.getLatest();
  return {
    success: true,
    symbols,
    cap: MAX_SYMBOLS,
    snapshotDate: snap?.date || null,
    generatedAt: snap?.generatedAt || null,
    items: symbols.map(s => snap?.symbols?.[s] || { symbol: s, pending: true }),
  };
}

exports.get = (req, res) => {
  const name = profileOr404(req, res); if (!name) return;
  res.json(view(name));
};

exports.add = async (req, res) => {
  const name = profileOr404(req, res); if (!name) return;
  const symbol = String(req.body?.symbol || '').trim().toUpperCase().replace(/\.NS$/, '');
  if (!SYMBOL_RE.test(symbol)) return res.status(400).json({ success: false, error: 'Invalid symbol' });
  const symbols = readSymbols(name);
  if (symbols.includes(symbol)) return res.json(view(name));
  if (symbols.length >= MAX_SYMBOLS) {
    return res.status(400).json({ success: false, error: `Watchlist is limited to ${MAX_SYMBOLS} stocks` });
  }
  try {
    await snapshotService.ensureSymbol(symbol);
  } catch (err) {
    if (err.notFound) return res.status(404).json({ success: false, error: `${symbol} was not found on NSE` });
    // other failures: add anyway; it will show as pending until the next pull
  }
  writeSymbols(name, [...symbols, symbol]);
  res.json(view(name));
};

exports.remove = (req, res) => {
  const name = profileOr404(req, res); if (!name) return;
  const symbol = String(req.params.symbol || '').toUpperCase();
  writeSymbols(name, readSymbols(name).filter(s => s !== symbol));
  res.json(view(name));
};
