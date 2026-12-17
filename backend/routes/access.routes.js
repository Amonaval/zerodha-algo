/**
 * Access + usage events (V1 Step 7).
 *   POST /api/access/signup  { name, inviteCode, sampleWatchlist? } -> creates (or signs into) profiles/{name}
 *   POST /api/events         { profile, event, meta? }             -> appends to profiles/{name}/usage.jsonl
 *
 * Invite codes enable registration. Existing data requires its issued token.
 * Only the designated owner can claim a tokenless legacy profile by owner code.
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const profileService = require('../services/profile.service');
const logger = require('../utils/logger');
const profileAuth = require('../middleware/profile-auth');
const {enabled:controlEnabled,getRuntimeControls}=require('../config/runtime-controls');

const router = express.Router();
const { SerialQueue } = require('../utils/serial-queue');
const signupQueue = new SerialQueue();
const PROFILES_DIR = path.join(__dirname, '../../profiles');
const NAME_RE = /^[a-z0-9_-]{2,30}$/;
const SAMPLE_WATCHLIST = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'SBIN'];
const EVENTS = new Set(['today_opened', 'why_clicked', 'stocks_added', 'stocks_removed', 'brief_opened', 'telegram_linked', 'feedback_clicked', 'signed_up', 'signed_in',
  'today_reviewed', 'watchlist_ready', 'my_stocks_opened', 'attention_item_opened', 'return_session', 'attention_useful_yes', 'attention_useful_no', 'would_have_noticed_yes', 'would_have_noticed_no']);

// Simple in-memory rate limit: 10 attempts / IP / hour
const attempts = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter(t => now - t < 3600e3);
  list.push(now);
  attempts.set(ip, list);
  return list.length > 10;
}

const inviteCodes = () => (process.env.INVITE_CODES || '').split(',').map(s => s.trim()).filter(Boolean);
const guestEnabled = () => process.env.GUEST_ACCESS !== 'false'&&controlEnabled('guestAccess');
const MAX_GUESTS = 500;

// null = sign-up disabled (no codes configured, production). Dev with no codes = open.
function codeValid(code) {
  const codes = inviteCodes();
  if (!codes.length) return process.env.NODE_ENV === 'production' ? null : true;
  const given = Buffer.from(String(code || ''));
  return codes.some(c => { const b = Buffer.from(c); return b.length === given.length && crypto.timingSafeEqual(b, given); });
}

const track = (name, event, meta) =>
  fs.promises.appendFile(
    path.join(PROFILES_DIR, name, 'usage.jsonl'),
    JSON.stringify({ ts: new Date().toISOString(), event, ...(meta ? { meta } : {}) }) + '\n'
  ).catch(() => {});

// What the sign-in screen needs to know
router.get('/access/config', (req, res) => {
  const needsCode = !!getRuntimeControls() || inviteCodes().length > 0 || !!process.env.OWNER_INVITE_CODE || process.env.NODE_ENV === 'production';
  res.json({ success: true, data: { needsCode, signupEnabled: controlEnabled('namedSignup')&&(getRuntimeControls()?.access.hasInvites()===true || inviteCodes().length > 0 || !!process.env.OWNER_INVITE_CODE || (!getRuntimeControls()&&process.env.NODE_ENV !== 'production')), guestEnabled: guestEnabled(), modeLocked: process.env.LOCK_DEMO_MODE === 'true' } });
});

// One-click "explore" account: no code, random name, sample watchlist, paper trading.
router.post('/access/guest', async (req, res) => {
  if (!guestEnabled()) return res.status(403).json({ success: false, message: 'Guest access is disabled.' });
  if (limited(req.ip)) return res.status(429).json({ success: false, message: 'Too many attempts. Try again later.' });
  try {
    const guests = fs.readdirSync(PROFILES_DIR).filter(n => n.startsWith('guest-')).length;
    if (guests >= MAX_GUESTS) return res.status(503).json({ success: false, message: 'Guest capacity reached. Please use an invite code.' });
    const name = 'guest-' + crypto.randomBytes(3).toString('hex');
    await profileService.createProfile({ name, displayName: name, capital: 100000, paperTrading: true });
    await fs.promises.writeFile(require('../utils/profile-paths').watchlistFile(name,true), JSON.stringify({ default: SAMPLE_WATCHLIST }, null, 2));
    const token = profileAuth.issueToken(name);
    await track(name, 'signed_up', { guest: true });
    res.json({ success: true, data: { name, token, created: true, guest: true } });
  } catch (err) {
    logger.error('[Access] guest failed:', err.message);
    res.status(500).json({ success: false, message: 'Could not create a guest profile.' });
  }
});

router.post('/access/signup', async (req, res) => {
  if(!controlEnabled('namedSignup'))return res.status(403).json({success:false,message:'Named profile registration is disabled.'});
  if (limited(req.ip)) return res.status(429).json({ success: false, message: 'Too many attempts. Try again later.' });
  const name = String(req.body?.name || '').trim().toLowerCase();
  const reserved = name === process.env.OWNER_PROFILE;
  const ownerCode = String(process.env.OWNER_INVITE_CODE || '');
  const given = String(req.body?.inviteCode || '');
  const access=getRuntimeControls()?.access;
  const invitation=reserved?'none':access?.invitation(name,given)||'none';
  const ok = invitation==='valid'?true:invitation==='invalid'?false:reserved ? !!ownerCode && Buffer.byteLength(ownerCode) === Buffer.byteLength(given) && crypto.timingSafeEqual(Buffer.from(ownerCode),Buffer.from(given)) : access&&!inviteCodes().length?false:codeValid(given);
  if (ok === null) return res.status(503).json({ success: false, message: 'Sign-up is not enabled on this server (no INVITE_CODES set).' });
  if (!ok) return res.status(403).json({ success: false, message: 'Invalid invite code.' });
  if (name.startsWith('guest-') || !NAME_RE.test(name)) return res.status(400).json({ success: false, message: 'Name: 2-30 characters, letters, numbers, - or _.' });
  try {
    await signupQueue.run(name, async () => {
    const dir = path.join(PROFILES_DIR, name);
    const exists = fs.existsSync(path.join(dir, 'config.json'));
    if(invitation==='valid'&&access.invitation(name,given)!=='valid')return res.status(403).json({success:false,message:'Invitation is no longer available.'});
    let token = null;
    if (exists) {
      if (!reserved || profileAuth.hasToken(name)) {
        return res.status(409).json({ success: false, message: 'That name is already taken. Choose another name. (If it is yours and you lost your browser session, ask the admin to reset it.)' });
      }
      token = profileAuth.issueToken(name);
    } else {
      if(invitation==='valid')access.consume(name,given);
      await profileService.createProfile({ name, displayName: name, capital: 100000, paperTrading: true });
      token = profileAuth.issueToken(name);
      if (req.body?.sampleWatchlist) {
        await fs.promises.writeFile(require('../utils/profile-paths').watchlistFile(name,true), JSON.stringify({ default: SAMPLE_WATCHLIST }, null, 2));
      }
    }
    await track(name, exists ? 'signed_in' : 'signed_up', { sampleWatchlist: !exists && !!req.body?.sampleWatchlist });
    res.json({ success: true, data: { name, token, created: !exists } });
    });
  } catch (err) {
    logger.error('[Access] signup failed:', err.message);
    res.status(500).json({ success: false, message: 'Could not create profile.' });
  }
});

router.post('/events', async (req, res) => {
  const { profile, event, meta } = req.body || {};
  if (!NAME_RE.test(String(profile || '')) || !EVENTS.has(event) || !fs.existsSync(path.join(PROFILES_DIR, profile, 'config.json'))) {
    return res.status(400).json({ success: false });
  }
  if (profileAuth.enabled() && (!req.profile || req.profile !== profile)) return res.status(403).json({success:false});
  const safeMeta = meta && typeof meta === 'object' && JSON.stringify(meta).length < 300 ? meta : undefined;
  await track(profile, event, safeMeta);
  res.json({ success: true });
});

module.exports = router;
