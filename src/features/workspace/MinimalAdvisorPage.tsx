import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  Alert,
  AppBar,
  Box,
  Card,
  CardContent,
  Chip,
  IconButton,
  Skeleton,
  Snackbar,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import CloudDoneOutlinedIcon from '@mui/icons-material/CloudDoneOutlined';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';
import CloudSyncRoundedIcon from '@mui/icons-material/CloudSyncRounded';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';

import { useAdvisor } from '../../store/AdvisorContext';
import {
  loadSettingsPage,
  preloadSettingsPage,
  scheduleIdleWarmup,
} from '../../services/prefetchManager';
import { CARD_CONTENT_SX, PAGE_CONTAINER_SX, WORKSPACE_GRID_SX } from '../../theme/layout';
import { isCreditDisplayPass } from '../../services/smartSolver';
import { CoreModuleCard } from './CoreModuleCard';
import { ProjectModuleCard } from './ProjectModuleCard';
import { FocusCoursesCard } from './FocusCoursesCard';
import { ThesisModuleCard } from './ThesisModuleCard';
import { SummaryHandoffPanel } from './SummaryHandoffPanel';

const SettingsPage = lazy(() =>
  loadSettingsPage().then((m) => ({ default: m.SettingsPage })),
);

const SettingsFallback: React.FC = () => (
  <Box sx={{ ...PAGE_CONTAINER_SX, pt: { xs: 1.8, sm: 2.5 } }} role="status" aria-label="加载设置页">
    <Box sx={{ maxWidth: 720, width: '100%' }}>
      <Skeleton variant="text" width={90} height={34} sx={{ mb: 1.5 }} />
      <Stack spacing={2}>
        <Card>
          <CardContent sx={CARD_CONTENT_SX}>
            <Skeleton variant="rounded" height={120} />
          </CardContent>
        </Card>
        <Card>
          <CardContent sx={CARD_CONTENT_SX}>
            <Skeleton variant="rounded" height={220} />
          </CardContent>
        </Card>
      </Stack>
    </Box>
  </Box>
);

export const MinimalAdvisorPage: React.FC = () => {
  const { state, evaluated, dispatch, syncCloudNow } = useAdvisor();
  const [activeView, setActiveView] = useState<'workspace' | 'settings'>('workspace');

  useEffect(() => scheduleIdleWarmup(), []);

  const creditLabel = `${evaluated.totalMajorCredits} / 60`;
  const isCreditDisplayOk = isCreditDisplayPass(evaluated.totalMajorCredits);
  const cloudTooltip =
    state.cloud.status === 'synced'
      ? `${state.cloud.realtime ? '实时已同步' : '已同步'}${state.cloud.revision ? ` #${state.cloud.revision}` : ''}`
      : state.cloud.status === 'syncing' || state.cloud.status === 'loading'
      ? '同步中'
      : '离线 · 点击重试';

  return (
    <Box sx={{ minHeight: '100vh', width: '100%', overflowX: 'clip', bgcolor: 'background.default', pb: 5 }}>
      {/* Minimal Fluid Sticky Top Bar */}
      <AppBar
        position="sticky"
        color="inherit"
        elevation={0}
        sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}
      >
        <Toolbar
          sx={{
            ...PAGE_CONTAINER_SX,
            minHeight: { xs: 54, sm: 60 },
            gap: { xs: 1, sm: 1.2 },
          }}
        >
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2, // 8px
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <SchoolRoundedIcon fontSize="small" />
          </Box>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              variant="subtitle1"
              noWrap
              sx={{ lineHeight: 1.2, fontSize: { xs: 15, sm: 16 } }}
            >
              选课配置
            </Typography>
          </Box>

          <Chip
            size="small"
            label={creditLabel}
            color={isCreditDisplayOk ? 'success' : 'error'}
            sx={{ fontFamily: 'monospace', fontWeight: 800, flexShrink: 0 }}
          />

          <Tooltip title={cloudTooltip}>
            <IconButton
              size="small"
              aria-label="云端同步"
              color={
                state.cloud.status === 'synced'
                  ? 'success'
                  : state.cloud.status === 'syncing' || state.cloud.status === 'loading'
                  ? 'primary'
                  : 'default'
              }
              onClick={() => { void syncCloudNow(); }}
              sx={{ minWidth: 38, minHeight: 38, flexShrink: 0 }}
            >
              {state.cloud.status === 'synced' ? (
                <CloudDoneOutlinedIcon fontSize="small" />
              ) : state.cloud.status === 'syncing' || state.cloud.status === 'loading' ? (
                <CloudSyncRoundedIcon fontSize="small" />
              ) : (
                <CloudOffOutlinedIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>

          <Tooltip title="设置">
            <IconButton
              size="small"
              aria-label="设置"
              color={activeView === 'settings' ? 'primary' : 'default'}
              onClick={() => setActiveView((v) => (v === 'settings' ? 'workspace' : 'settings'))}
              onPointerEnter={preloadSettingsPage}
              onFocus={preloadSettingsPage}
              onTouchStart={preloadSettingsPage}
              sx={{ minWidth: 38, minHeight: 38, flexShrink: 0 }}
            >
              <SettingsRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>

          <Tooltip title={state.themeMode === 'light' ? '深色' : '浅色'}>
            <IconButton
              size="small"
              onClick={() => dispatch({ type: 'TOGGLE_THEME' })}
              sx={{ minWidth: 38, minHeight: 38, flexShrink: 0 }}
            >
              {state.themeMode === 'light' ? (
                <DarkModeOutlinedIcon fontSize="small" />
              ) : (
                <LightModeOutlinedIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      {activeView === 'settings' ? (
        <Suspense fallback={<SettingsFallback />}>
          <SettingsPage onBack={() => setActiveView('workspace')} />
        </Suspense>
      ) : (
        <Box sx={{ ...PAGE_CONTAINER_SX, pt: { xs: 1.8, sm: 2.5 } }}>
          {/* Main 4 Modules (Left) + Live Summary & Handoff Widgets (Right sticky from md+ / 900px+) */}
          <Box sx={WORKSPACE_GRID_SX}>
            <Stack spacing={2} sx={{ minWidth: 0, width: '100%' }}>
              <CoreModuleCard />
              <ProjectModuleCard />
              <FocusCoursesCard />
              <ThesisModuleCard />
            </Stack>

            <Box
              sx={{
                minWidth: 0,
                width: '100%',
                position: { md: 'sticky' },
                top: { md: 74 },
                maxHeight: { md: 'calc(100vh - 88px)' },
                overflowY: { md: 'auto' },
                pr: { md: 0.2 },
              }}
            >
              <SummaryHandoffPanel />
            </Box>
          </Box>
        </Box>
      )}

      {/* Global Toast at Top so it never blocks bottom cards or buttons */}
      <Snackbar
        open={state.toast.open}
        autoHideDuration={1800}
        onClose={() => dispatch({ type: 'CLOSE_TOAST' })}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        sx={{ top: { xs: 62, sm: 68 } }}
      >
        <Alert
          onClose={() => dispatch({ type: 'CLOSE_TOAST' })}
          severity={state.toast.severity}
          variant="filled"
          sx={{ borderRadius: 2 }}
        >
          {state.toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};
