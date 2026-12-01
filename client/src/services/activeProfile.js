// Active profile for this browser (localStorage).
// Dev builds fall back to 'amol' until you sign out; production builds always require sign-in.
export const getActiveProfile = () => {
  const stored = localStorage.getItem('activeProfile');
  if (stored) return stored;
  if (process.env.NODE_ENV !== 'production' && !localStorage.getItem('signedOut')) return 'amol';
  return null;
};
export const setActiveProfile = (name) => {
  localStorage.setItem('activeProfile', name);
  localStorage.removeItem('signedOut');
};
export const clearActiveProfile = () => {
  localStorage.removeItem('activeProfile');
  localStorage.setItem('signedOut', '1');
};
