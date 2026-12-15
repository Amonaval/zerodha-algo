import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { createAlgoTheme } from '../design-system/theme';
import Account from './Account';

createRoot(document.getElementById('root')).render(
  <ThemeProvider theme={createAlgoTheme('dark')}>
    <CssBaseline />
    <Account />
  </ThemeProvider>,
);
