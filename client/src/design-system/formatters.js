const valid = value => typeof value === 'number' && Number.isFinite(value);
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
export const formatINR = value => valid(value) ? inr.format(value) : '—';
export const formatPercent = value => valid(value) ? (value > 0 ? '+' : '') + value.toFixed(2) + '%' : '—';
export const changeTone = value => !valid(value) || value === 0 ? 'text.secondary' : value > 0 ? 'success.main' : 'error.main';
