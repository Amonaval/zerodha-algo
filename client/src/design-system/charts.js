import { useTheme } from '@mui/material/styles';

// Shared theme for existing chart adapters. No data transformation or new dependency.
export function useChartPalette() {
  const { palette } = useTheme();
  return { grid: palette.divider, text: palette.text.secondary, foreground: palette.text.primary,
    primary: palette.primary.main, positive: palette.success.main, negative: palette.error.main, attention: palette.warning.main,
    tooltip: { background: palette.background.paper, border: '1px solid ' + palette.divider, color: palette.text.primary, borderRadius: 8, fontSize: 12 } };
}
