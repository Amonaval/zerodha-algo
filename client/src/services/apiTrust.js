// Compare the final Axios URI against the browser's actual origin. The only
// cross-origin exception is the existing local development API on port 5000.
const isLoopback = hostname => ['localhost', '127.0.0.1', '[::1]'].includes(hostname);

export function isTrustedApiRequest(config, pageHref, allowDevLoopback, resolveUri) {
  try {
    if (!config || typeof config.url !== 'string' || !config.url.trim()) return false;
    const page = new URL(pageHref);
    const uri = resolveUri(config);
    if (typeof uri !== 'string' || !uri.trim()) return false;
    const target = new URL(uri, page);
    if (!['http:', 'https:'].includes(page.protocol) ||
        !['http:', 'https:'].includes(target.protocol) ||
        target.username || target.password) return false;
    if (target.pathname !== '/api' && !target.pathname.startsWith('/api/')) return false;
    if (target.origin === page.origin) return true;
    return !!allowDevLoopback && page.protocol === 'http:' &&
      target.protocol === 'http:' && isLoopback(page.hostname) &&
      isLoopback(target.hostname) && target.port === '5000';
  } catch (_) {
    return false;
  }
}
