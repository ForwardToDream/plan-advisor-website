import { createTheme } from '@mui/material/styles';
import type { FutureImCurriculumTag } from '../types/advisor';

export function getFutureImTagStyles(tag: FutureImCurriculumTag, mode: 'light' | 'dark') {
  if (!tag) return null;
  const isLight = mode === 'light';
  if (tag === 'required') {
    return isLight
      ? {
          label: '必修',
          fullLabel: '通用必修',
          bgcolor: '#dbeafe',
          hoverBg: '#bfdbfe',
          borderColor: '#2563eb',
          textColor: '#1e3a8a',
          badgeBg: '#2563eb',
          badgeText: '#ffffff',
        }
      : {
          label: '必修',
          fullLabel: '通用必修',
          bgcolor: 'rgba(37, 99, 235, 0.24)',
          hoverBg: 'rgba(37, 99, 235, 0.34)',
          borderColor: '#60a5fa',
          textColor: '#dbeafe',
          badgeBg: '#3b82f6',
          badgeText: '#ffffff',
        };
  }
  return isLight
    ? {
        label: '选修',
        fullLabel: '通用选修',
        bgcolor: '#ffedd5',
        hoverBg: '#fed7aa',
        borderColor: '#ea580c',
        textColor: '#9a3412',
        badgeBg: '#ea580c',
        badgeText: '#ffffff',
      }
    : {
        label: '选修',
        fullLabel: '通用选修',
        bgcolor: 'rgba(234, 88, 12, 0.24)',
        hoverBg: 'rgba(234, 88, 12, 0.34)',
        borderColor: '#fb923c',
        textColor: '#ffedd5',
        badgeBg: '#f97316',
        badgeText: '#ffffff',
      };
}

export function createAdvisorTheme(mode: 'light' | 'dark') {
  const isLight = mode === 'light';
  const paperBg = isLight ? '#ffffff' : '#162032';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isLight ? '#1e3a8a' : '#60a5fa',
        light: '#3b82f6',
        dark: '#172554',
      },
      secondary: {
        main: isLight ? '#6d28d9' : '#a78bfa',
      },
      success: {
        main: isLight ? '#047857' : '#34d399',
      },
      warning: {
        main: isLight ? '#b45309' : '#fbbf24',
      },
      error: {
        main: isLight ? '#b91c1c' : '#f87171',
      },
      background: {
        default: isLight ? '#f3f5f9' : '#0b1120',
        paper: paperBg,
      },
    },
    typography: {
      fontFamily: [
        '"Inter"',
        '"SF Pro Display"',
        '"Noto Sans SC"',
        '"PingFang SC"',
        '"Microsoft YaHei"',
        'sans-serif',
      ].join(','),
      h5: { fontWeight: 800, letterSpacing: '-0.02em' },
      h6: { fontWeight: 700, letterSpacing: '-0.01em' },
      subtitle1: { fontWeight: 700 },
      subtitle2: { fontWeight: 700 },
      button: { textTransform: 'none', fontWeight: 700 },
    },
    shape: {
      borderRadius: 4, // MUI multiplier base: 2 => 8px, 2.5 => 10px, 3 => 12px
    },
    components: {
      MuiCard: {
        defaultProps: { variant: 'outlined' },
        styleOverrides: {
          root: {
            borderRadius: 10,
            borderColor: isLight ? '#e2e8f0' : '#263449',
            boxShadow: isLight ? '0 1px 3px rgba(15, 23, 42, 0.04)' : 'none',
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { backgroundImage: 'none' },
          outlined: { borderColor: isLight ? '#e2e8f0' : '#263449' },
        },
      },
      MuiDialog: {
        defaultProps: {
          transitionDuration: 0,
        },
        styleOverrides: {
          paper: {
            backgroundColor: paperBg,
            backgroundImage: 'none',
            boxShadow: isLight
              ? '0 20px 50px rgba(15, 23, 42, 0.24)'
              : '0 20px 50px rgba(0, 0, 0, 0.6)',
            '&:not(.MuiDialog-paperFullScreen)': {
              borderRadius: 12,
              margin: 16,
              width: 'calc(100% - 32px)',
            },
          },
        },
      },
      MuiTooltip: {
        defaultProps: {
          enterTouchDelay: 120,
          leaveTouchDelay: 3500,
        },
      },
      MuiBackdrop: {
        styleOverrides: {
          root: {
            backgroundColor: 'rgba(15, 23, 42, 0.52)',
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 8,
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            boxShadow: 'none',
            '&:hover': { boxShadow: 'none' },
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            borderRadius: 8,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            borderRadius: 6,
          },
        },
      },
    },
  });
}
