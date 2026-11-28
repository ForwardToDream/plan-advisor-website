import React from 'react';
import {
  Box,
  Button,
  Divider,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';

import { useAdvisor } from '../../store/AdvisorContext';
import { CourseBucket } from '../../types/advisor';
import { buildPlanExportJson } from '../../services/handoffService';
import { InfoTooltip } from '../../components/InfoTooltip';

const BUCKET_META: { key: CourseBucket; label: string; color: string }[] = [
  { key: 'core', label: '核心课', color: '#1e40af' },
  { key: 'project', label: '项目制', color: '#047857' },
  { key: 'foreign_new', label: '国外课', color: '#7c3aed' },
  { key: 'school_focus', label: '校内课', color: '#0284c7' },
  { key: 'thesis', label: '毕设', color: '#475569' },
];

const GoogleLogoIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.28a12 12 0 0 0 0 10.76l4-3.09Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"
    />
  </svg>
);

const GeminiLogoIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
    <defs>
      <linearGradient id="gemini-mark-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#4285F4" />
        <stop offset="50%" stopColor="#9B72CB" />
        <stop offset="100%" stopColor="#D96570" />
      </linearGradient>
    </defs>
    <path
      fill="url(#gemini-mark-grad)"
      d="M12 1.5c.6 5.4 5.1 9.9 10.5 10.5-5.4.6-9.9 5.1-10.5 10.5-.6-5.4-5.1-9.9-10.5-10.5C6.9 11.4 11.4 6.9 12 1.5Z"
    />
  </svg>
);

const AntigravityLogoIcon: React.FC = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
    <defs>
      <linearGradient id="ag-mark-grad" x1="2" y1="21" x2="22" y2="3" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#4285F4" />
        <stop offset="45%" stopColor="#34A853" />
        <stop offset="75%" stopColor="#FBBC05" />
        <stop offset="100%" stopColor="#EA4335" />
      </linearGradient>
    </defs>
    <path
      d="M4.2 19.6C6.9 12.1 9.5 4.4 12 4.4s5.1 7.7 7.8 15.2c.4 1.1-.6 1.7-1.6 1-2.1-1.4-4-2.8-6.2-2.8s-4.1 1.4-6.2 2.8c-1 .7-2 .1-1.6-1Z"
      fill="none"
      stroke="url(#ag-mark-grad)"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const OpenAiLogoIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
    <path
      fill="currentColor"
      d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9 5.98 5.98 0 0 0 4.5 2.01 6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.73-7.07Zm-9.02 12.6a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5Zm-9.66-4.13a4.47 4.47 0 0 1-.53-3.01l.14.08 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06l-4.84 2.79a4.5 4.5 0 0 1-6.14-1.64ZM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9Zm16.6 3.86-5.84-3.37 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.49 4.49 0 0 1-.68 8.1v-5.68a.79.79 0 0 0-.4-.68Zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86 6.29 11.7a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.8.8 0 0 0-.39.68v6.72Zm1.1-2.36 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5v-3Z"
    />
  </svg>
);

const CodexLogoIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
    <rect x="2.5" y="3.5" width="19" height="17" rx="4.5" fill="none" stroke="currentColor" strokeWidth="2" />
    <path
      d="M8.5 9.5 11.5 12l-3 2.5M13 14.5h3"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SummaryHandoffPanel: React.FC = React.memo(() => {
  const { state, evaluated } = useAdvisor();
  const isCreditDisplayOk =
    evaluated.totalMajorCredits >= 59.99 && evaluated.totalMajorCredits <= 60.51;

  const handleDownloadJson = () => {
    const payload = buildPlanExportJson(state.plan, evaluated);
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = `智能制造大师班方案_${stamp}.json`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
  };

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
      {/* Live Credit Counter + 5-segment Bar */}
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

      {/* 6 Compact Policy Gates with exact policy tooltips (hover on desktop, tap on mobile) */}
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
                  <CheckCircleRoundedIcon color="success" sx={{ fontSize: 14, flexShrink: 0 }} />
                ) : g.status === 'warn' ? (
                  <WarningAmberRoundedIcon color="warning" sx={{ fontSize: 14, flexShrink: 0 }} />
                ) : (
                  <ErrorRoundedIcon color="error" sx={{ fontSize: 14, flexShrink: 0 }} />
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

      {/* Single Clean Export Action */}
      <Button
        fullWidth
        size="medium"
        variant="contained"
        startIcon={<DownloadRoundedIcon />}
        onClick={handleDownloadJson}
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
        <Stack direction="row" alignItems="flex-start" spacing={0.75}>
          <InfoOutlinedIcon sx={{ fontSize: 15, color: 'text.secondary', mt: '2px', flexShrink: 0 }} />
          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.55 }}>
            <Box component="span" sx={{ color: 'text.primary', fontWeight: 700 }}>
              免责声明：
            </Box>
            课程数据非官方来源，规划与校验结果可能存在误差，使用即视为自行承担相应后果。
          </Typography>
        </Stack>
      </Paper>

      <Paper
        variant="outlined"
        sx={{
          borderRadius: 2.5,
          minWidth: 0,
          width: '100%',
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            px: { xs: 1.6, sm: 2 },
            py: 0.95,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 0.85,
          }}
        >
          <Stack direction="row" alignItems="center" spacing={0.5} sx={{ flexShrink: 0 }}>
            <GoogleLogoIcon />
            <GeminiLogoIcon />
            <AntigravityLogoIcon />
          </Stack>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ fontWeight: 500, letterSpacing: '0.01em' }}>
            Powered by{' '}
            <Box component="span" sx={{ color: 'text.primary', fontWeight: 700 }}>
              Google Gemini · Antigravity
            </Box>
          </Typography>
        </Box>
        <Divider />
        <Box
          sx={{
            px: { xs: 1.6, sm: 2 },
            py: 0.95,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 0.85,
            color: 'text.primary',
          }}
        >
          <Stack direction="row" alignItems="center" spacing={0.55} sx={{ flexShrink: 0 }}>
            <OpenAiLogoIcon />
            <CodexLogoIcon />
          </Stack>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ fontWeight: 500, letterSpacing: '0.01em' }}>
            Powered by{' '}
            <Box component="span" sx={{ color: 'text.primary', fontWeight: 700 }}>
              OpenAI ChatGPT · CodeX
            </Box>
          </Typography>
        </Box>
      </Paper>
    </Stack>
  );
});
