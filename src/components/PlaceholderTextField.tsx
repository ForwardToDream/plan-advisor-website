import React, { useId, useRef, useState } from 'react';
import { Box, type SxProps, type Theme } from '@mui/material';
import {
  findNextPlaceholderRange,
  findPlaceholderAtCursor,
  findPlaceholderForAtomicDelete,
  splitPlaceholderSegments,
} from '../services/placeholderUtils';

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
  '&.MuiChip-clickable:hover': {
    bgcolor: theme.palette.mode === 'dark' ? 'rgba(250, 204, 21, 0.34)' : '#fde047',
  },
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

type EditableEl = HTMLTextAreaElement | HTMLInputElement;

/**
 * Apple Pages + VS Code Snippet atomic placeholder interactions:
 * - Single click inside any `「待填...」` selects the whole token so typing replaces it immediately.
 * - Backspace/Delete at a placeholder boundary deletes the entire token atomically.
 * - Tab / Shift+Tab jumps sequentially across placeholders (optionally delegating across sibling fields).
 */
function useAtomicPlaceholderHandlers<T extends EditableEl>({
  value,
  onChange,
  externalRef,
  onTabJump,
}: {
  value: string;
  onChange: (next: string) => void;
  externalRef?: React.RefObject<T | null>;
  onTabJump?: (direction: 'next' | 'prev') => boolean;
}) {
  const internalRef = useRef<T | null>(null);
  const elRef = externalRef ?? internalRef;

  const selectRange = (el: T, start: number, end: number) => {
    try {
      el.setSelectionRange(start, end);
    } catch {
      // Ignore if input type does not support selection range
    }
  };

  const handleClick = (e: React.MouseEvent<T>) => {
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === null || end === null || start !== end) return;
    const hit = findPlaceholderAtCursor(value, start);
    if (hit) {
      selectRange(el, hit.start, hit.end);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<T>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === null || end === null) return;

    if (e.key === 'Backspace' || e.key === 'Delete') {
      const target = findPlaceholderForAtomicDelete(value, start, end, e.key);
      if (target) {
        e.preventDefault();
        const nextVal = value.slice(0, target.start) + value.slice(target.end);
        onChange(nextVal);
        window.requestAnimationFrame(() => {
          if (elRef.current) selectRange(elRef.current, target.start, target.start);
        });
      }
      return;
    }

    if (e.key === 'Tab') {
      const backwards = e.shiftKey;
      const anchor = backwards ? start : end;
      const inField = findNextPlaceholderRange(value, anchor, backwards);
      if (inField) {
        e.preventDefault();
        selectRange(el, inField.start, inField.end);
        return;
      }
      if (onTabJump && onTabJump(backwards ? 'prev' : 'next')) {
        e.preventDefault();
      }
    }
  };

  return { elRef, handleClick, handleKeyDown };
}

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
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  onTabJump?: (direction: 'next' | 'prev') => boolean;
}

/**
 * Outlined auto-growing textarea with inline red-on-yellow `「待填...」` highlights and atomic click/delete/Tab editing.
 */
export const PlaceholderTextField: React.FC<PlaceholderTextFieldProps> = ({
  label,
  value,
  onChange,
  minRows = 2,
  inputRef,
  onTabJump,
}) => {
  const inputId = useId();
  const [focused, setFocused] = useState(false);
  const { elRef, handleClick, handleKeyDown } = useAtomicPlaceholderHandlers<HTMLTextAreaElement>({
    value,
    onChange,
    externalRef: inputRef,
    onTabJump,
  });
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

        <Box
          component="textarea"
          ref={elRef}
          id={inputId}
          value={value}
          rows={minRows}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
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

/** Single-line standard-underline input with inline red-on-yellow `「待填...」` highlight and atomic click/delete editing. */
export const PlaceholderInlineInput: React.FC<{
  value: string;
  placeholder?: string;
  ariaLabel?: string;
  onChange: (next: string) => void;
}> = ({ value, placeholder, ariaLabel, onChange }) => {
  const [focused, setFocused] = useState(false);
  const { elRef, handleClick, handleKeyDown } = useAtomicPlaceholderHandlers<HTMLInputElement>({
    value,
    onChange,
  });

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
        ref={elRef}
        type="text"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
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
