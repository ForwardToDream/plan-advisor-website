import React from 'react';
import { Box, type BoxProps } from '@mui/material';
import { CommitSlider } from '../../../components/CommitSlider';

const FOREIGN_CREDIT_MARKS = [
  { value: 2, label: '2' },
  { value: 2.5, label: '2.5' },
  { value: 3, label: '3' },
];

export function normalizeForeignCreditStep(credits: number): number {
  const clamped = Math.min(3, Math.max(2, credits));
  return Math.round(clamped * 2) / 2;
}

/** Shared 2 ~ 2.5 ~ 3 credit slider backed by the thumb-only axis-locked CommitSlider. */
export const ForeignCreditSlider: React.FC<{
  value: number;
  ariaLabel: string;
  onDraftChange?: (credits: number) => void;
  onCommit: (credits: number) => void;
  width?: BoxProps['width'];
}> = React.memo(({ value, ariaLabel, onDraftChange, onCommit, width = 96 }) => (
  <Box
    sx={{
      width,
      px: 0.9,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
    }}
    onClick={(e) => e.stopPropagation()}
  >
    <CommitSlider
      size="small"
      color="secondary"
      min={2}
      max={3}
      step={0.5}
      marks={FOREIGN_CREDIT_MARKS}
      aria-label={ariaLabel}
      value={normalizeForeignCreditStep(value)}
      onDraftChange={onDraftChange}
      onCommit={onCommit}
      sx={{
        mb: 1.15,
        mt: 0.2,
        '& .MuiSlider-markLabel': {
          fontSize: 10,
          top: 22,
        },
      }}
    />
  </Box>
));
