// Active profile for this browser. Sign-up / switching arrives in Step 7; until then default to 'amol'.
export const getActiveProfile = () => localStorage.getItem('activeProfile') || 'amol';
export const setActiveProfile = (name) => localStorage.setItem('activeProfile', name);
