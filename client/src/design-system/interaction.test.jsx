import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import { createAlgoTheme } from './theme';
import { PercentChange } from './components';
import HoldingsEditor from '../components/Portfolio/HoldingsEditor';
import { PaperTradeDialog } from '../components/TradeJournal/PaperPortfolio';
import api from '../services/api.service';
import { PrivateQueryProvider } from '../services/PrivateQueryProvider';

vi.mock('../services/api.service', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../services/activeProfile', () => ({ getActiveProfile: () => 'fixture', subscribeSessionInvalidation: () => () => {} }));

let host, root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test.each(['light', 'dark'])('holding fields retain labels and numeric constraints in %s mode', async mode => {
  api.get.mockResolvedValue({ data: { holdings: [] } });
  await act(async () => {
    root.render(<ThemeProvider theme={createAlgoTheme(mode)}><PrivateQueryProvider subject="fixture" mode="demo"><HoldingsEditor /></PrivateQueryProvider></ThemeProvider>);
  });
  const [symbol, quantity, price] = host.querySelectorAll('input');
  expect(symbol.labels[0].textContent).toContain('NSE symbol');
  expect(symbol.maxLength).toBe(20);
  expect(quantity.labels[0].textContent).toContain('Quantity');
  expect(quantity.min).toBe('1');
  expect(quantity.step).toBe('1');
  expect(price.min).toBe('0');
  expect(price.step).toBe('any');
  expect(host.querySelector('button[type=submit]').disabled).toBe(true);
  expect(api.post).not.toHaveBeenCalled();
});

test('paper editor opens a labelled portal and Escape dismisses without saving', async () => {
  const cancel = vi.fn();
  await act(async () => {
    root.render(<PaperTradeDialog state={{ mode: 'new' }} onCancel={cancel} />);
  });
  const dialog = document.querySelector('[role=dialog]');
  expect(host.contains(dialog)).toBe(false);
  expect(document.getElementById(dialog.getAttribute('aria-labelledby')).textContent).toContain('New paper trade');
  const symbol = dialog.querySelector('input');
  expect(document.activeElement).toBe(symbol);
  await act(async () => {
    symbol.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
  expect(cancel).toHaveBeenCalledOnce();
  expect(api.post).not.toHaveBeenCalled();
});

test.each(['light', 'dark'])('financial tones resolve through the %s palette', async mode => {
  const theme = createAlgoTheme(mode);
  await act(async () => {
    root.render(<ThemeProvider theme={theme}>
      <PercentChange value={1} /><PercentChange value={-1} /><PercentChange value={null} />
    </ThemeProvider>);
  });
  const palette = [theme.palette.success.main, theme.palette.error.main, theme.palette.text.secondary];
  [...host.children].forEach((label, i) => {
    const probe = document.createElement('span');
    probe.style.color = palette[i];
    expect(getComputedStyle(label).color).toBe(probe.style.color);
  });
  expect(host.textContent).toBe('+1.00%-1.00%—');
});
