import { createTheme, alpha } from '@mui/material/styles';

export const tokens = {
  light: { canvas: '#f6f8fa', surface: '#ffffff', text: '#17212e', muted: '#526173', border: '#dce3eb', accent: '#2457c5', positive: '#167346', negative: '#b42336', attention: '#955600' },
  dark: { canvas: '#10151d', surface: '#171e28', text: '#e5ebf3', muted: '#a5b1c2', border: '#303b49', accent: '#8bb4ff', positive: '#69d5a0', negative: '#ff8993', attention: '#f0be69' },
};
export function createAlgoTheme(mode = 'dark') {
  mode = mode === 'light' ? 'light' : 'dark';
  const t = tokens[mode];
  const selected = alpha(t.accent, mode === 'dark' ? 0.15 : 0.09);
  return createTheme({
    palette: { mode, primary: { main: t.accent }, secondary: { main: t.muted },
      success: { main: t.positive }, error: { main: t.negative }, warning: { main: t.attention },
      background: { default: t.canvas, paper: t.surface }, text: { primary: t.text, secondary: t.muted }, divider: t.border },
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      fontSize: 14, h1: { fontSize: '1.75rem', fontWeight: 700 }, h2: { fontSize: '1.5rem', fontWeight: 700 },
      h3: { fontSize: '1.5rem', fontWeight: 650, fontVariantNumeric: 'tabular-nums' },
      h4: { fontSize: '1.5rem', fontWeight: 650, letterSpacing: '-.025em' },
      h5: { fontSize: '1.2rem', fontWeight: 650, letterSpacing: '-.015em' },
      h6: { fontSize: '1rem', fontWeight: 650 }, body1: { fontSize: '.875rem', lineHeight: 1.6 },
      body2: { fontSize: '.8125rem', lineHeight: 1.55 }, caption: { fontSize: '.75rem', lineHeight: 1.5 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiCssBaseline: { styleOverrides: {
        body: { fontVariantNumeric: 'tabular-nums', scrollbarColor: t.border + ' ' + t.canvas },
        'a': { color: t.accent }, ':focus-visible': { outline: '2px solid ' + t.accent, outlineOffset: 3 },
        '@media (prefers-reduced-motion: reduce)': { '*, *::before, *::after': { scrollBehavior: 'auto !important', animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important' } },
      } },
      MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' }, outlined: { borderColor: t.border } } },
      MuiCard: { defaultProps: { variant: 'outlined' }, styleOverrides: { root: { borderColor: t.border, backgroundImage: 'none' } } },
      MuiCardContent: { styleOverrides: { root: { padding: 16, '&:last-child': { paddingBottom: 16 } } } },
      MuiAppBar: { defaultProps: { elevation: 0, color: 'inherit' }, styleOverrides: { root: { backgroundColor: t.surface, borderBottom: '1px solid ' + t.border } } },
      MuiDrawer: { styleOverrides: { paper: { backgroundColor: t.surface } } },
      MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 7, minHeight: 34 } } },
      MuiIconButton: { styleOverrides: { root: { borderRadius: 7 } } },
      MuiChip: { styleOverrides: { root: { borderRadius: 6, fontWeight: 500 } } },
      MuiTableCell: { styleOverrides: { root: { borderColor: t.border, fontVariantNumeric: 'tabular-nums' }, head: { color: t.muted, fontWeight: 650, whiteSpace: 'nowrap' }, sizeSmall: { padding: '8px 12px' } } },
      MuiTableContainer: { styleOverrides: { root: { maxWidth: '100%' } } },
      MuiTextField: { defaultProps: { size: 'small', variant: 'outlined' } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 7 }, notchedOutline: { borderColor: t.border } } },
      MuiListItemButton: { styleOverrides: { root: { borderRadius: 7, '&.Mui-selected, &.active': { backgroundColor: selected, color: t.accent }, '&.active .MuiListItemIcon-root': { color: t.accent } } } },
      MuiTooltip: { styleOverrides: { tooltip: { fontSize: '.75rem' } } },
    },
  });
}
