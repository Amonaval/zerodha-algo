// A non-secret UI safety latch, never authentication or an ownership mapping.
export const IDENTITY_MARKER = 'es.identity.account';
export const hasAccountMarker = () => !!localStorage.getItem(IDENTITY_MARKER);
const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
export function markAccountTransition() {
  localStorage.setItem(IDENTITY_MARKER, 'transition:' + hex(crypto.getRandomValues(new Uint8Array(16))));
}
// A stable digest of the opaque view lets OAuth callbacks notify other tabs
// without persisting the view itself or causing reload ping-pong.
export async function recordVerifiedSession(sessionKey, current = () => true) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sessionKey));
  const value = 'verified:' + hex(new Uint8Array(digest));
  if (current() && localStorage.getItem(IDENTITY_MARKER) !== value) localStorage.setItem(IDENTITY_MARKER, value);
}
export function allowLocalEntry() {
  localStorage.removeItem(IDENTITY_MARKER);
}
