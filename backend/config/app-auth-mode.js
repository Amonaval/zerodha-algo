'use strict';

// Hosted mode must not reach the legacy server, jobs, or socket handlers.
// Remove this guard only when the separate hosted entry point is reviewed.
function assertLegacyRuntime(env = process.env) {
  const mode = env.APP_AUTH_MODE === undefined ? 'legacy' : env.APP_AUTH_MODE;
  if (mode === 'legacy') return mode;
  if (mode === 'supabase') throw new Error('Hosted authentication is not enabled: isolation gates are incomplete.');
  throw new Error('Invalid APP_AUTH_MODE. Expected legacy or supabase.');
}

module.exports = { assertLegacyRuntime };
