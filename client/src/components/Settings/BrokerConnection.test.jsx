import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import axios from 'axios';
import BrokerConnection from './BrokerConnection';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));
vi.mock('../../services/activeProfile', () => ({ clearActiveProfile: vi.fn() }));

test.each(['connected', 'cancelled'])('broker result %s is consumed without losing navigation state', async result => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  axios.get.mockResolvedValue({ data: { success: true, enabled: false } });
  let current, navigate;
  function Screen() {
    const location = useLocation();
    const go = useNavigate();
    current = location;
    navigate = go;
    return location.pathname === '/settings' ? <BrokerConnection /> : null;
  }
  const settings = {
    pathname: '/settings',
    search: '?symbol=INFY&broker=' + result + '&symbol=TCS',
    hash: '#portfolio',
    state: { from: 'watchlist' },
  };
  try {
    await act(async () => {
      root.render(<MemoryRouter initialEntries={['/my-stocks', settings]}><Screen /></MemoryRouter>);
    });
    expect(current).toMatchObject({ ...settings, search: '?symbol=INFY&symbol=TCS' });
    expect(host.textContent.includes('did not complete')).toBe(result !== 'connected');
    expect(axios.get).toHaveBeenCalledWith('/api/broker/status', expect.any(Object));
    await act(async () => navigate(-1));
    expect(current.pathname).toBe('/my-stocks');
    await act(async () => navigate(1));
    expect(current.search).toBe('?symbol=INFY&symbol=TCS');
    expect(host.textContent).not.toContain('did not complete');
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  }
});
