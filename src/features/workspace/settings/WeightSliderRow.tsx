import React, { useEffect, useState } from 'react';
import { Box, Chip, Stack, Typography } from '@mui/material';
import { CommitSlider } from '../../../components/CommitSlider';

interface WeightSliderRowProps {
  title: string;
  subtitle?: string;
  badge?: { label: string; bgcolor: string; color: string };
  value: number;
  onCommit: (next: number) => void;
}

export const WeightSliderRow: React.FC<WeightSliderRowProps> = React.memo(
  ({ title, subtitle, badge, value, onCommit }) => {
    const [displayValue, setDisplayValue] = useState(value);

    useEffect(() => {
      setDisplayValue(value);
    }, [value]);

    return (
      <Box
        sx={{
          py: 0.75,
          borderBottom: 1,
          borderColor: 'divider',
          '&:last-of-type': { borderBottom: 0 },
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          spacing={{ xs: 0.25, sm: 1.5 }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" alignItems="center" spacing={0.75}>
              <Typography variant="body2" fontWeight={600} noWrap title={title}>
                {title}
              </Typography>
              {badge && (
                <Chip
                  size="small"
                  label={badge.label}
                  sx={{
                    height: 18,
                    fontSize: 10,
                    bgcolor: badge.bgcolor,
                    color: badge.color,
                    flexShrink: 0,
                  }}
                />
              )}
            </Stack>
            {subtitle && (
              <Typography variant="caption" color="text.secondary" noWrap display="block">
                {subtitle}
              </Typography>
            )}
          </Box>

          <Stack
            direction="row"
            alignItems="center"
            spacing={1.2}
            sx={{ width: { xs: '100%', sm: 190 }, flexShrink: 0 }}
          >
            <CommitSlider
              size="small"
              min={0}
              max={100}
              step={1}
              value={value}
              aria-label={`${title}权重`}
              onDraftChange={setDisplayValue}
              onCommit={onCommit}
            />
            <Typography
              variant="caption"
              fontFamily="monospace"
              fontWeight={700}
              sx={{ width: 28, textAlign: 'right', flexShrink: 0 }}
            >
              {displayValue}
            </Typography>
          </Stack>
        </Stack>
      </Box>
    );
  },
);
