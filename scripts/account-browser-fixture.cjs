'use strict';
// Built-client browser acceptance with fixed synthetic identities, no external
// auth credentials, no legacy imports, no provider network or email calls.
const { createHostedAuthApp } = require('../backend/hosted-auth/app');
const origin = 'http://127.0.0.1:5190';
const token = 'fixture.header.signature';
const user = { id: '12345678-1234-4234-8234-123456789abc', role: 'authenticated',
  is_anonymous: false, email: 'fixture@example.invalid', email_confirmed_at: '2026-12-15T00:00:00Z' };
const issued = { data: { access_token: token, expires_in: 3600 } };
const reject = { error: { status: 401 } };
const provider = {
  email: true, google: true, password: true,
  signInPassword: async (email, password) => email === user.email && password === 'fixture-password' ? issued : reject,
  googleUrl: (challenge, callback) => 'https://fixture.supabase.co/auth/v1/authorize?' + new URLSearchParams({ challenge, callback }),
  exchange: async code => code === 'fixture-code' ? issued : reject,
  sendEmail: async () => ({ data: {} }),
  verifyEmail: async (email, code) => email === user.email && code === '123456' ? issued : reject,
  getUser: async value => value === token ? { data: { user } } : reject,
  logout: async () => ({ data: null }),
};
createHostedAuthApp({ provider, origin }).listen(5190, '127.0.0.1');
