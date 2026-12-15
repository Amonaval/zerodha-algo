'use strict';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JWT = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i;
const MAX_HEADER_LENGTH = 8192;

function readBearer(req) {
  const value = req.headers?.authorization;
  if (typeof value !== 'string' || value.length > MAX_HEADER_LENGTH) return null;
  if (Array.isArray(req.rawHeaders)) {
    const count = req.rawHeaders.filter((v, i) => i % 2 === 0 && v.toLowerCase() === 'authorization').length;
    if (count > 1) return null;
  }
  return JWT.exec(value)?.[1] || null;
}

// getUser is the injected project's authenticated SDK auth.getUser(jwt) method.
// It must perform server-side verification; parsing a JWT is NOT verification.
// This middleware is intentionally not mounted on legacy routes or sockets.
function createVerifiedIdentity({ getUser, timeoutMs = 5000 } = {}) {
  if (typeof getUser !== 'function') throw new TypeError('A trusted getUser verifier is required.');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000) throw new TypeError('Invalid verification timeout.');
  return async function verifiedIdentity(req, res, next) {
    res.set('Cache-Control', 'no-store');
    const deny = (status, code) => res.status(status).json({ success: false, code });
    // Never combine legacy credentials with a hosted account.
    if (req.headers?.['x-profile'] !== undefined || req.headers?.['x-profile-token'] !== undefined || req.profile !== undefined || req.identity !== undefined) {
      return deny(401, 'identity_conflict');
    }
    const token = readBearer(req);
    if (!token) return deny(401, 'authentication_required');
    let result;
    let timer;
    try {
      result = await Promise.race([
        Promise.resolve().then(() => getUser(token)),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Verification timeout')), timeoutMs); }),
      ]);
    } catch (_) {
      return deny(503, 'identity_unavailable');
    } finally {
      clearTimeout(timer);
    }
    if (result?.error) {
      const status = result.error.status;
      return [400, 401, 403].includes(status) ? deny(401, 'invalid_session') : deny(503, 'identity_unavailable');
    }
    const user = result?.data?.user;
    if (!user || typeof user.id !== 'string' || !UUID.test(user.id) || user.id === '00000000-0000-0000-0000-000000000000') {
      return deny(503, 'identity_unavailable');
    }
    if (user.role !== 'authenticated' || user.is_anonymous !== false || typeof user.email !== 'string' || !user.email.trim() ||
        typeof user.email_confirmed_at !== 'string' || !Number.isFinite(Date.parse(user.email_confirmed_at))) {
      return deny(403, 'verified_account_required');
    }
    // Do not attach provider metadata, tokens, or admin privileges. Ownership
    // uses this subject only; downstream routes must enforce their own policy.
    req.identity = Object.freeze({ subject: user.id.toLowerCase() });
    return next();
  };
}

module.exports = { createVerifiedIdentity, readBearer };
