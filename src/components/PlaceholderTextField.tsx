import React, { useId, useState } from 'react';
import { Box, type SxProps, type Theme } from '@mui/material';
import { splitPlaceholderSegments } from '../services/placeholderUtils';

/** Vivid red-on-yellow highlight matching exported .docx placeholder styling in both light & dark themes. */
export const PLACEHOLDER_CHIP_SX: SxProps<Theme> = (theme) => ({
  height: 21,
  fontSize: 11,
  fontWeight: 700,
  bgcolor: theme.palette.mode === 'dark' ? 'rgba(250, 204, 21, 0.22)' : '#fef08a',
  color: theme.palette.mode === 'dark' ? '#fca5a5' : '#b91c1c',
  border: 1,
  borderColor: theme.palette.mode === 'dark' ? 'rgba(250, 204, 21, 0.65)' : '#f59e0b',
  '& .MuiChip-label': { px: 0.85 },
});

const MARK_SX: SxProps<Theme> = (theme) => ({
  bgcolor: theme.palette.mode === 'dark' ? 'rgba(250, 204, 21, 0.28)' : '#fef08a',
  color: theme.palette.mode === 'dark' ? '#fca5a5' : '#dc2626',
  borderRadius: '3px',
  boxShadow:
    theme.palette.mode === 'dark'
      ? '0 0 0 1px rgba(250, 204, 21, 0.45)'
      : '0 0 0 1px rgba(220, 38, 38, 0.24)',
  padding: 0,
  margin: 0,
  fontWeight: 'inherit',
});

/** Render arbitrary text with any `「待填...」` spans highlighted inline in vivid red-on-yellow. */
export const HighlightedPlaceholderText: React.FC<{ text: string }> = ({ text }) => (
  <>
    {splitPlaceholderSegments(text).map((seg, idx) =>
      seg.isPlaceholder ? (
        <Box key={idx} component="mark" data-placeholder-highlight="true" sx={MARK_SX}>
          {seg.text}
        </Box>
      ) : (
        <React.Fragment key={idx}>{seg.text}</React.Fragment>
      ),
    )}
  </>
);

const SHARED_TEXT_LAYER_SX = {
  gridArea: '1 / 1',
  margin: 0,
  padding: '11px 14px',
  fontFamily: 'inherit',
  fontSize: '0.875rem',
  lineHeight: 1.65,
  letterSpacing: 'normal',
  whiteSpace: 'pre-wrap',
  overflowWrap: 'break-word',
  wordBreak: 'break-word',
  boxSizing: 'border-box',
  width: '100%',
} as const;

interface PlaceholderTextFieldProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  minRows?: number;
}

/**
 * Outlined auto-growing textarea that highlights `「待填...」` placeholders directly inline in vivid red-on-yellow.
 * Uses a pixel-matched CSS grid overlay so native IME input, selection, and caret positioning stay 100% exact.
 */
export const PlaceholderTextField: React.FC<PlaceholderTextFieldProps> = ({
  label,
  value,
  onChange,
  minRows = 2,
}) => {
  const inputId = useId();
  const [focused, setFocused] = useState(false);
  const minHeightPx = Math.round(minRows * 23 + 22);

  return (
    <Box
      sx={(theme) => ({
        position: 'relative',
        borderRadius: 2,
        bgcolor: 'background.paper',
        border: focused ? 2 : 1,
        borderColor: focused
          ? 'primary.main'
          : theme.palette.mode === 'dark'
          ? 'rgba(255, 255, 255, 0.23)'
          : 'rgba(0, 0, 0, 0.23)',
        margin: focused ? '-1px' : 0,
        transition: 'border-color 0.15s ease',
        '&:hover': !focused
          ? {
              borderColor: theme.palette.text.primary,
            }
          : undefined,
      })}
    >
      <Box
        component="label"
        htmlFor={inputId}
        sx={{
          position: 'absolute',
          top: -9,
          left: 10,
          px: 0.6,
          fontSize: 12,
          lineHeight: 1.2,
          bgcolor: 'background.paper',
          color: focused ? 'primary.main' : 'text.secondary',
          pointerEvents: 'none',
          zIndex: 2,
        }}
      >
        {label}
      </Box>

      <Box sx={{ display: 'grid', minHeight: minHeightPx }}>
        {/* Layer 1: Identical-metrics visual backdrop with inline red-on-yellow placeholder marks */}
        <Box
          aria-hidden="true"
          sx={{
            ...SHARED_TEXT_LAYER_SX,
            pointerEvents: 'none',
            color: 'text.primary',
            minHeight: minHeightPx,
          }}
        >
          <HighlightedPlaceholderText text={value} />
          {(value.length === 0 || value.endsWith('\n')) && '\u200b'}
        </Box>

        {/* Layer 2: Real native transparent textarea for exact cursor, IME, copy/paste, and accessibility */}
        <Box
          component="textarea"
          id={inputId}
          value={value}
          rows={minRows}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value)}
          sx={(theme) => ({
            ...SHARED_TEXT_LAYER_SX,
            minHeight: minHeightPx,
            border: 0,
            outline: 'none',
            resize: 'none',
            overflow: 'hidden',
            background: 'transparent',
            color: 'transparent',
            WebkitTextFillColor: 'transparent',
            caretColor: theme.palette.text.primary,
            zIndex: 1,
            '&::selection': {
              backgroundColor:
                theme.palette.mode === 'dark'
                  ? 'rgba(96, 165, 250, 0.35)'
                  : 'rgba(37, 99, 235, 0.22)',
              WebkitTextFillColor: 'transparent',
            },
          })}
        />
      </Box>
    </Box>
  );
};

const INLINE_INPUT_LAYER_SX = {
  gridArea: '1 / 1',
  margin: 0,
  padding: '4px 0 5px',
  fontFamily: 'inherit',
  fontSize: { xs: 13, sm: 14 },
  fontWeight: 600,
  lineHeight: 1.45,
  letterSpacing: 'normal',
  whiteSpace: 'pre',
  overflow: 'hidden',
  boxSizing: 'border-box',
  width: '100%',
} as const;

/** Single-line standard-underline input with inline red-on-yellow `「待填...」` highlight (used for project titles). */
export const PlaceholderInlineInput: React.FC<{
  value: string;
  placeholder?: string;
  ariaLabel?: string;
  onChange: (next: string) => void;
}> = ({ value, placeholder, ariaLabel, onChange }) => {
  const [focused, setFocused] = useState(false);

  return (
    <Box
      sx={(theme) => ({
        position: 'relative',
        flex: 1,
        minWidth: 0,
        display: 'grid',
        borderBottom: focused ? 2 : 1,
        borderColor: focused
          ? 'primary.main'
          : theme.palette.mode === 'dark'
          ? 'rgba(255, 255, 255, 0.42)'
          : 'rgba(0, 0, 0, 0.42)',
        mb: focused ? '-1px' : 0,
        transition: 'border-color 0.15s ease',
        '&:hover': !focused ? { borderColor: theme.palette.text.primary } : undefined,
      })}
    >
      <Box
        aria-hidden="true"
        sx={{
          ...INLINE_INPUT_LAYER_SX,
          pointerEvents: 'none',
          color: value ? 'text.primary' : 'text.disabled',
        }}
      >
        {value ? <HighlightedPlaceholderText text={value} /> : placeholder || '\u200b'}
      </Box>
      <Box
        component="input"
        type="text"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        sx={(theme) => ({
          ...INLINE_INPUT_LAYER_SX,
          border: 0,
          outline: 'none',
          background: 'transparent',
          color: 'transparent',
          WebkitTextFillColor: 'transparent',
          caretColor: theme.palette.text.primary,
          zIndex: 1,
          '&::placeholder': { color: 'transparent', WebkitTextFillColor: 'transparent' },
          '&::selection': {
            backgroundColor:
              theme.palette.mode === 'dark'
                ? 'rgba(96, 165, 250, 0.35)'
                : 'rgba(37, 99, 235, 0.22)',
            WebkitTextFillColor: 'transparent',
          },
        })}
      />
    </Box>
  );
};
