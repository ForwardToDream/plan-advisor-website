import React, { lazy, Suspense, useState } from 'react';
import {
  Box,
  Button,
  Divider,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import {
  CheckCircleIcon,
  DownloadIcon,
  ErrorCircleIcon,
  InfoCircleIcon,
  WarningTriangleIcon,
} from '../../components/AppIcons';

import { useAdvisor } from '../../store/AdvisorContext';
import { CourseBucket } from '../../types/advisor';
import { EMPTY_EXPORT_IDENTITY, type ExportIdentity } from '../../services/export/exportIdentity';
import { loadExportDialog } from '../../services/prefetchManager';
import { isCreditDisplayPass } from '../../services/smartSolver';
import { InfoTooltip } from '../../components/InfoTooltip';
import { BrandCreditsCard } from './summary/BrandCreditsCard';

const ExportDialog = lazy(() =>
  loadExportDialog().then((m) => ({ default: m.ExportDialog })),
);

const BUCKET_META: { key: CourseBucket; label: string; color: string }[] = [
  { key: 'core', label: '核心课', color: '#1e40af' },
  { key: 'project', label: '项目制', color: '#047857' },
  { key: 'foreign_new', label: '国外课', color: '#7c3aed' },
  { key: 'school_focus', label: '校内课', color: '#0284c7' },
  { key: 'thesis', label: '毕设', color: '#475569' },
];

export const SummaryHandoffPanel: React.FC = React.memo(() => {
  const { evaluated } = useAdvisor();
  const [exportOpen, setExportOpen] = useState(false);
  // Purely in-memory session state: never persisted to localStorage or synced to cloud
  const [exportIdentity, setExportIdentity] = useState<ExportIdentity>(EMPTY_EXPORT_IDENTITY);
  const isCreditDisplayOk = isCreditDisplayPass(evaluated.totalMajorCredits);

  return (
    <Stack spacing={1.4} sx={{ minWidth: 0, width: '100%' }}>
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.6, sm: 2 },
          borderRadius: 2.5,
          minWidth: 0,
          width: '100%',
          overflow: 'hidden',
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.8 }}>
          <Typography variant="subtitle1">学分概览</Typography>
          <Typography
            variant="h5"
            fontFamily="monospace"
            color={isCreditDisplayOk ? 'success.main' : 'error.main'}
          >
            {evaluated.totalMajorCredits}
            <Typography component="span" variant="caption" color="text.secondary">
              {' '}/ 60
            </Typography>
          </Typography>
        </Stack>

        <Box
          sx={{
            display: 'flex',
            height: 9,
            borderRadius: 1,
            overflow: 'hidden',
            bgcolor: 'action.hover',
            mb: 0.9,
          }}
        >
          {BUCKET_META.map((b) => {
            const cr = evaluated.bucketCredits[b.key];
            if (cr <= 0) return null;
            const pct = (cr / Math.max(60, evaluated.totalMajorCredits)) * 100;
            return (
              <InfoTooltip key={b.key} title={`${b.label}：${cr} 学分`}>
                <Box sx={{ width: `${pct}%`, bgcolor: b.color, cursor: 'pointer', transition: 'width 0.2s ease' }} />
              </InfoTooltip>
            );
          })}
        </Box>

        <Stack direction="row" flexWrap="wrap" gap={0.9} sx={{ mb: 1.2 }}>
          {BUCKET_META.map((b) => (
            <Stack key={b.key} direction="row" alignItems="center" spacing={0.4}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: b.color }} />
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11 }}>
                {b.label} {evaluated.bucketCredits[b.key]}
              </Typography>
            </Stack>
          ))}
        </Stack>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 0.75,
          }}
        >
          {evaluated.gates.map((g) => (
            <InfoTooltip key={g.id} title={g.tooltip} arrow placement="top">
              <Paper
                variant="outlined"
                sx={{
                  p: 0.75,
                  borderRadius: 2,
                  minWidth: 0,
                  overflow: 'hidden',
                  bgcolor: 'background.default',
                  cursor: 'pointer',
                  borderColor:
                    g.status === 'error'
                      ? 'error.main'
                      : g.status === 'warn'
                      ? 'warning.light'
                      : undefined,
                }}
              >
                <Stack direction="row" alignItems="center" spacing={0.5} sx={{ minWidth: 0 }}>
                  {g.status === 'pass' ? (
                    <CheckCircleIcon color="success" sx={{ fontSize: 14, flexShrink: 0 }} />
                  ) : g.status === 'warn' ? (
                    <WarningTriangleIcon color="warning" sx={{ fontSize: 14, flexShrink: 0 }} />
                  ) : (
                    <ErrorCircleIcon color="error" sx={{ fontSize: 14, flexShrink: 0 }} />
                  )}
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: 11 }}>
                    {g.label}
                  </Typography>
                </Stack>
                <Typography variant="caption" fontFamily="monospace" fontWeight={800} noWrap display="block" sx={{ pl: 2.2 }}>
                  {g.value}
                </Typography>
              </Paper>
            </InfoTooltip>
          ))}
        </Box>

        <Divider sx={{ my: 1.3 }} />

        <Button
          fullWidth
          size="medium"
          variant="contained"
          startIcon={<DownloadIcon fontSize="small" />}
          onClick={() => setExportOpen(true)}
          onPointerEnter={() => { void loadExportDialog(); }}
          sx={{ minHeight: 40 }}
        >
          导出
        </Button>
      </Paper>

      <Paper
        variant="outlined"
        sx={{
          px: { xs: 1.5, sm: 1.75 },
          py: 1,
          borderRadius: 2.5,
          minWidth: 0,
          width: '100%',
        }}
      >
        <Stack direction="row" alignItems="center" spacing={0.85}>
          <InfoCircleIcon sx={{ fontSize: 15, color: 'text.secondary', flexShrink: 0 }} />
          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.55 }}>
            <Box component="span" sx={{ color: 'text.primary', fontWeight: 700 }}>
              免责声明：
            </Box>
            数据非官方来源，规划与校验结果仅供参考，使用时请一定自行核对。
          </Typography>
        </Stack>
      </Paper>

      <BrandCreditsCard />

      {exportOpen && (
        <Suspense fallback={null}>
          <ExportDialog
            identity={exportIdentity}
            onChangeIdentity={setExportIdentity}
            onClose={() => setExportOpen(false)}
          />
        </Suspense>
      )}
    </Stack>
  );
});
