import { formatINR, formatPercent, changeTone } from './formatters';
test('missing values never become zero', () => { expect(formatINR(null)).toBe('—'); expect(formatPercent(undefined)).toBe('—'); expect(changeTone(NaN)).toBe('text.secondary'); });
test('zero and signed percentages', () => { expect(formatPercent(0)).toBe('0.00%'); expect(formatPercent(2)).toBe('+2.00%'); expect(formatPercent(-2)).toBe('-2.00%'); });
