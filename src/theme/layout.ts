import { useMediaQuery, useTheme } from '@mui/material';

/** Shared responsive outer container spacing across all pages (wide desktop <-> narrow mobile). */
export const PAGE_CONTAINER_SX = {
  width: '100%',
  maxWidth: 1840,
  mx: 'auto',
  px: { xs: 1.5, sm: 3, xl: 4 },
} as const;

/** Unified 2-column (md+) / 1-column (xs-sm) page grid ratio across main workspace & settings. */
export const WORKSPACE_GRID_SX = {
  display: 'grid',
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr)',
    md: 'minmax(0, 1.45fr) minmax(320px, 390px)',
    xl: 'minmax(0, 1.75fr) minmax(350px, 430px)',
  },
  gap: { xs: 1.8, md: 2.5, xl: 3 },
  alignItems: 'start',
} as const;

/** Unified card padding across all workspace and settings cards. */
export const CARD_CONTENT_SX = {
  p: { xs: 1.6, sm: 2.2 },
  '&:last-child': { pb: { xs: 1.6, sm: 2.2 } },
} as const;

/** Shared breakpoint check so dialogs adapt to full-screen on narrow screens. */
export function useCompactViewport(): boolean {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.down('sm'));
}
