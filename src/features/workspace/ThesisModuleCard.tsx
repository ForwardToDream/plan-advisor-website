import React from 'react';
import {
  Card,
  CardContent,
  Chip,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useAdvisor } from '../../store/AdvisorContext';
import { CARD_CONTENT_SX } from '../../theme/layout';

export const ThesisModuleCard: React.FC = React.memo(() => {
  const { state, dispatch } = useAdvisor();

  return (
    <Card sx={{ minWidth: 0, width: '100%' }}>
      <CardContent sx={CARD_CONTENT_SX}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', sm: 'center' }}
          spacing={1.2}
          sx={{ minWidth: 0 }}
        >
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <Typography variant="subtitle1" sx={{ fontSize: { xs: 15, sm: 16 } }}>
              毕业设计
            </Typography>
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`${state.plan.thesisCredits} cr`}
              sx={{ fontFamily: 'monospace', fontWeight: 800, height: 24 }}
            />
          </Stack>

          <ToggleButtonGroup
            size="small"
            exclusive
            color="primary"
            value={state.plan.thesisCredits}
            onChange={(_, v: 10 | 13 | null) => v && dispatch({ type: 'SET_THESIS_CREDITS', credits: v })}
            sx={{ width: { xs: '100%', sm: 'auto' }, maxWidth: '100%' }}
          >
            <ToggleButton
              value={10}
              sx={{
                flex: { xs: 1, sm: 'none' },
                px: { xs: 1, sm: 1.8 },
                minHeight: 38,
                fontSize: { xs: 12, sm: 12.5 },
              }}
            >
              10 cr
            </ToggleButton>
            <ToggleButton
              value={13}
              sx={{
                flex: { xs: 1, sm: 'none' },
                px: { xs: 1, sm: 1.8 },
                minHeight: 38,
                fontSize: { xs: 12, sm: 12.5 },
              }}
            >
              13 cr
            </ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </CardContent>
    </Card>
  );
});
