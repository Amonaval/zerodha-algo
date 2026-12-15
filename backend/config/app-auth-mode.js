'use strict';

// Hosted mode must not reach the legacy server, jobs, or socket handlers.
// Remove this guard only when the separate hosted entry point is reviewed.
function assertLegacyRuntime(env = process.env) {
  const mode = env.APP_AUTH_MODE === undefined ? 'legacy' : env.APP_AUTH_MODE;
  if (mode === 'legacy') return mode;
  if (mode === 'supabase') throw new Error('Supabase mode uses the isolated account preview. Run npm run start:account-preview with its private environment (see docs/SETUP_AND_CONFIGURATION.md). Legacy routes remain disabled.');
  throw new Error('Invalid APP_AUTH_MODE. Expected legacy or supabase.');
}

module.exports = { assertLegacyRuntime };
