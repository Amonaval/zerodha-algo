// In-memory request lifetime. A generation distinguishes re-login even when the
// same profile and token are reused. Storage comparison also detects other tabs.
export function createRequestScope(readIdentity) {
  let generation = 0;
  const requests = new WeakMap();
  return {
    capture(config) {
      requests.set(config, { generation, identity: readIdentity() });
    },
    invalidate() { generation += 1; },
    isCurrent(config) {
      const captured = requests.get(config);
      if (!captured) return true;
      const current = readIdentity();
      return captured.generation === generation &&
        captured.identity.profile === current.profile &&
        captured.identity.token === current.token;
    },
  };
}
