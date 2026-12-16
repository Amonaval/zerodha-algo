// One lifetime for requests made outside TanStack Query, including writes.
let generation = new AbortController();
export function sessionSignal(signal) {
  return signal ? AbortSignal.any([generation.signal, signal]) : generation.signal;
}
export function cancelSession() {
  generation.abort();
  generation = new AbortController();
}
export function refreshIdentity(path) {
  window.dispatchEvent(new CustomEvent('equitysaar:identity', { detail: path }));
}
