// A non-secret UI safety latch, never authentication or an ownership mapping.
export const IDENTITY_MARKER = 'es.identity.account';
export const hasAccountMarker = () => !!localStorage.getItem(IDENTITY_MARKER);
export function markAccountTransition() {
  localStorage.setItem(IDENTITY_MARKER, crypto.randomUUID());
}
export function allowLocalEntry() {
  localStorage.removeItem(IDENTITY_MARKER);
}
