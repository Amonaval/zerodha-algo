'use strict';
// Presence is a deny signal, never proof of authentication. Reject even malformed
// or expired account cookies on the legacy API/socket boundary.
const SESSION = 'es_account_session';
const hasAccountCookie = req => (req.headers?.cookie || '').split(';')
  .some(value => value.trim().split('=')[0].trim() === SESSION);
module.exports = { SESSION, hasAccountCookie };
