import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createAlgoTheme } from '../../design-system/theme';
import { PrivateQueryProvider } from '../../services/PrivateQueryProvider';
import api from '../../services/api.service';
import HoldingsEditor from './HoldingsEditor';

vi.mock('../../services/api.service', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../../services/activeProfile', () => ({ subscribeSessionInvalidation: () => () => {} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

test('accessible fields send numeric values and display only confirmed holdings', async () => {
  api.get.mockResolvedValue({ data: { holdings: [] } });
  api.post.mockResolvedValue({ data: { holdings: [{ symbol: 'INFY', qty: 3, avgPrice: 123.45 }] } });
  const user = userEvent.setup();
  render(<ThemeProvider theme={createAlgoTheme('light')}><PrivateQueryProvider subject="fixture" mode="demo"><HoldingsEditor /></PrivateQueryProvider></ThemeProvider>);
  await screen.findByText('No holdings yet.');
  const save = screen.getByRole('button', { name: 'Add / update' });
  expect(save.disabled).toBe(true);
  await user.type(screen.getByLabelText('NSE symbol'), 'infy');
  await user.type(screen.getByLabelText('Quantity'), '3');
  await user.type(screen.getByLabelText('Avg buy price (₹)'), '123.45');
  expect(api.post).not.toHaveBeenCalled();
  await user.click(save);
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/portfolio/holdings', { profile: 'fixture', symbol: 'INFY', qty: 3, avgPrice: 123.45 }));
  expect(await screen.findByText('INFY · 3 @ ₹123.45')).toBeTruthy();
});
