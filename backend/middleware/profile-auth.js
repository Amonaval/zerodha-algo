/**
 * Per-profile secret token (V1 validation environment).
 *
 * Sign-up issues a random token (stored hashed in profiles/{name}/auth.json); the browser keeps it and
 * sends X-Profile-Token on every /api call. Knowing a profile NAME is therefore not enough to read or
 * change it. This is NOT a full auth system - just the smallest thing that stops impersonation.
 *
 * Enabled when NODE_ENV=production (override: PROFILE_AUTH=true|false). Rules when enabled:
 *   - any request naming a profile (path /profiles/:name, ?profile=, body.profile, X-Profile) needs its token
 *   - per-user prefixes (/today /portfolio /attribution /paper /paper-trade) must name a profile (no 'amol' default)
 *   - profile list/create/delete/import/export and every other non-GET without a profile are refused
 *     (orders, strategies, alerts, scanner watch, kite auth, demo toggle are owner-only tools)
 *   - public read-only market data (GET without a profile) stays open
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PROFILES_DIR = path.join(__dirname, '../../profiles');
const NAME_RE = /^[a-z0-9_-]{1,30}$/i;
const PER_USER = ['/today', '/portfolio', '/attribution', '/paper', '/paper-trade'];
const OPEN_POST = ['/backtest'];

const enabled = () => process.env.NODE_ENV === 'production' ||
  process.env.EQUITYSAAR_LOCAL_ACCOUNT_SECTION === 'true' || process.env.PROFILE_AUTH === 'true';
const hash = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const authFile = name => path.join(PROFILES_DIR, name, 'auth.json');

function issueToken(name) {
  const token = crypto.randomBytes(24).toString('hex');
  fs.writeFileSync(authFile(name), JSON.stringify({ tokenHash: hash(token), createdAt: new Date().toISOString() }));
  return token;
}
const hasToken = name => fs.existsSync(authFile(name));

function verify(name, token) {
  if (typeof name !== 'string' || typeof token !== 'string' || !NAME_RE.test(name)) return false;
  try {
    const stored = Buffer.from(JSON.parse(fs.readFileSync(authFile(name), 'utf8')).tokenHash || '');
    const given = Buffer.from(hash(token));
    return stored.length === given.length && crypto.timingSafeEqual(stored, given);
  } catch (_) { return false; }
}

function middleware(req, res, next) {
  // Match Express's case-insensitive routes and optional trailing slash.
  // Keep the actual profile name case-sensitive for token verification.
  const route = req.path.toLowerCase().replace(/\/$/, '');
  if (route.startsWith('/access/'))return next();
  if (!enabled() && !route.startsWith('/workspace/') && !req.get('x-profile'))return next();
  const expectedMode=req.get('x-data-mode');
  if(expectedMode&&route!=='/demo/mode'&&expectedMode!==(require('../config/kite.config').isDemoMode()?'demo':'live'))
    return res.status(409).json({code:'mode_changed'});
  const deny = (status, message) => res.status(status).json({ success: false, code: 'profile_auth', message });

  const m = req.path.match(/^\/profiles\/([^/]+)/i);
  if (route === '/profiles' || route.startsWith('/profiles/library') || route.startsWith('/profiles/telegram')) {
    return deny(403, 'Not available on this server.');
  }
  if (m && /^\/profiles\/[^/]+\/(export|import)/.test(route)) return deny(403, 'Not available on this server.');
  if (m && req.method === 'DELETE' && route === '/profiles/' + m[1].toLowerCase()) return deny(403, 'Not available on this server.');

  const names = [m && m[1], req.query.profile, req.body?.profile, req.get('x-profile')].filter(v => v != null && v !== '');
  if (names.some(v => typeof v !== 'string' || !NAME_RE.test(v)) || new Set(names).size > 1) return deny(403,'Conflicting or invalid profile identity.');
  const named = names[0] || null;
  const perUser = m || PER_USER.some(p => route === p || route.startsWith(p + '/'));

  if (!named) {
    if (perUser) return deny(401, 'Sign in required.');
    if (req.method === 'GET' || req.method === 'HEAD' || OPEN_POST.includes(route)) return next();
    return deny(403, 'Not available on this server.');
  }
  if (!verify(String(named), req.get('x-profile-token'))) return deny(401, 'Invalid or missing sign-in. Please sign in again.');
  req.profile = String(named);
  next();
}

module.exports = { middleware, issueToken, hasToken, verify, enabled };
