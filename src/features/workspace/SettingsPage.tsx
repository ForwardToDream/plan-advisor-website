import React from 'react';
import { Box, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';

import { PAGE_CONTAINER_SX } from '../../theme/layout';
import { PreferenceEditorCard } from './settings/PreferenceEditorCard';
import { RebalanceLockCard } from './settings/RebalanceLockCard';

interface SettingsPageProps {
  onBack: () => void;
}

/** Application settings view composing rebalance lock controls and preference sliders. */
export const SettingsPage: React.FC<SettingsPageProps> = ({ onBack }) => (
  <Box sx={{ ...PAGE_CONTAINER_SX, pt: { xs: 1.8, sm: 2.5 } }}>
    <Box sx={{ maxWidth: 720, width: '100%' }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.8 }}>
        <Tooltip title="返回">
          <IconButton size="small" aria-label="返回" onClick={onBack} sx={{ minWidth: 36, minHeight: 36 }}>
            <ArrowBackRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Typography variant="h6" sx={{ fontSize: { xs: 16, sm: 18 } }}>
          设置
        </Typography>
      </Stack>

      <Stack spacing={2}>
        <RebalanceLockCard />
        <PreferenceEditorCard />
      </Stack>
    </Box>
  </Box>
);
