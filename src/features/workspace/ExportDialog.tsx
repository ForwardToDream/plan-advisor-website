import React, { useState } from 'react';
import {
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { CloseXIcon, DownloadIcon, SyllabusDocIcon } from '../../components/AppIcons';
import {
  HighlightedPlaceholderText,
  PLACEHOLDER_CHIP_SX,
} from '../../components/PlaceholderTextField';
import {
  getProjectSemesterPeriod,
  resolveAttachment3Dossier,
  resolveProjectSemester,
} from '../../data/attachment3Presets';
import { countPlaceholders, ph } from '../../services/placeholderUtils';
import { defaultProjectTitle } from '../../services/smartSolver';
import {
  downloadAllAttachmentsZip,
  downloadPlanJsonOnly,
  downloadSingleAttachment1,
  downloadSingleAttachment3,
  downloadSingleAttachment4,
} from '../../services/export/docxExportBundle';
import type { ExportIdentity } from '../../services/export/exportIdentity';
import { useAdvisor } from '../../store/AdvisorContext';
import { useCompactViewport } from '../../theme/layout';
import { SEMESTER_LABELS } from '../../types/advisor';
import { ExportIdentityFields } from './export/ExportIdentityFields';

export const ExportDialog: React.FC<{
  identity: ExportIdentity;
  onChangeIdentity: (next: ExportIdentity) => void;
  onClose: () => void;
}> = ({ identity, onChangeIdentity, onClose }) => {
  const { state, evaluated, dispatch } = useAdvisor();
  const isCompact = useCompactViewport();
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const foreignCourses = evaluated.courses.filter((c) => c.bucket === 'foreign_new');

  const runExport = async (key: string, action: () => Promise<void> | void) => {
    setBusyKey(key);
    try {
      await action();
    } catch {
      dispatch({ type: 'SHOW_TOAST', message: '导出失败，请重试', severity: 'warning' });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Dialog open onClose={onClose} fullScreen={isCompact} fullWidth maxWidth="sm" scroll="paper">
      <DialogTitle
        component="div"
        sx={{ py: 1.35, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
      >
        <Typography variant="h6">导出材料</Typography>
        <Tooltip title="关闭">
          <IconButton size="small" aria-label="关闭" onClick={onClose}>
            <CloseXIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </DialogTitle>

      <DialogContent dividers sx={{ px: { xs: 2, sm: 2.5 }, py: 2 }}>
        <Stack spacing={1.75}>
          <ExportIdentityFields value={identity} onChange={onChangeIdentity} />

          <Button
            fullWidth
            size="large"
            variant="contained"
            disabled={busyKey !== null}
            startIcon={
              busyKey === 'zip' ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <DownloadIcon fontSize="small" />
              )
            }
            onClick={() =>
              void runExport('zip', () => downloadAllAttachmentsZip(state.plan, evaluated, identity))
            }
            sx={{ minHeight: 42 }}
          >
            全部打包（ZIP）
          </Button>

          <Divider />

          <Stack spacing={1.05}>
            <Paper variant="outlined" sx={{ p: 1.05, borderRadius: 2 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                <Stack direction="row" alignItems="center" spacing={0.85} sx={{ minWidth: 0 }}>
                  <SyllabusDocIcon fontSize="small" color="primary" />
                  <Stack sx={{ minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={700} noWrap>
                      附件 1 · 培养方案
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      150 学分全表 · .docx
                    </Typography>
                  </Stack>
                </Stack>
                <Tooltip title="下载附件 1">
                  <IconButton
                    size="small"
                    aria-label="下载附件 1"
                    disabled={busyKey !== null}
                    onClick={() =>
                      void runExport('att1', () => downloadSingleAttachment1(state.plan, evaluated, identity))
                    }
                  >
                    {busyKey === 'att1' ? (
                      <CircularProgress size={16} />
                    ) : (
                      <DownloadIcon fontSize="small" />
                    )}
                  </IconButton>
                </Tooltip>
              </Stack>
            </Paper>

            {state.plan.projects.map((proj, idx) => {
              const sem = resolveProjectSemester(proj, idx);
              const dossier = resolveAttachment3Dossier(proj, idx);
              const displayTitle = proj.title || defaultProjectTitle(idx + 1);
              const pendingCount = countPlaceholders([
                dossier.title,
                dossier.content,
                dossier.objectives,
                dossier.resources,
                dossier.expectedOutcomes,
                dossier.deliverables,
                dossier.completionCriteria,
                ...dossier.stages.map((s) => s.goal),
              ]);
              const key = `att3-${proj.id}`;
              return (
                <Paper key={proj.id} variant="outlined" sx={{ p: 1.05, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                    <Stack direction="row" alignItems="center" spacing={0.85} sx={{ minWidth: 0 }}>
                      <SyllabusDocIcon fontSize="small" color="success" />
                      <Stack sx={{ minWidth: 0 }}>
                        <Stack direction="row" alignItems="center" spacing={0.6} flexWrap="wrap" useFlexGap>
                          <Typography variant="body2" fontWeight={700} noWrap>
                            附件 3 · <HighlightedPlaceholderText text={displayTitle} />
                          </Typography>
                          <Chip
                            size="small"
                            color="success"
                            variant="outlined"
                            label={`${proj.credits} cr · ${SEMESTER_LABELS[sem]}`}
                            sx={{ height: 18, fontSize: 10.5, fontFamily: 'monospace' }}
                          />
                          {pendingCount > 0 && (
                            <Chip
                              size="small"
                              label={`待填 ${pendingCount}`}
                              sx={PLACEHOLDER_CHIP_SX}
                            />
                          )}
                        </Stack>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {getProjectSemesterPeriod(sem)}
                        </Typography>
                      </Stack>
                    </Stack>
                    <Tooltip title="下载附件 3">
                      <IconButton
                        size="small"
                        aria-label={`下载附件 3 ${proj.title || idx + 1}`}
                        disabled={busyKey !== null}
                        onClick={() =>
                          void runExport(key, () => downloadSingleAttachment3(state.plan, idx, identity))
                        }
                      >
                        {busyKey === key ? (
                          <CircularProgress size={16} />
                        ) : (
                          <DownloadIcon fontSize="small" />
                        )}
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Paper>
              );
            })}

            {foreignCourses.map((fc, idx) => {
              const key = `att4-${fc.id}`;
              return (
                <Paper key={fc.id} variant="outlined" sx={{ p: 1.05, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                    <Stack direction="row" alignItems="center" spacing={0.85} sx={{ minWidth: 0 }}>
                      <SyllabusDocIcon fontSize="small" color="secondary" />
                      <Stack sx={{ minWidth: 0 }}>
                        <Stack direction="row" alignItems="center" spacing={0.6}>
                          <Typography variant="body2" fontWeight={700} noWrap>
                            附件 4 · {fc.name}
                          </Typography>
                          <Chip
                            size="small"
                            color="secondary"
                            variant="outlined"
                            label={`${fc.credits} cr · ${Math.round(fc.credits * 16)}h`}
                            sx={{ height: 18, fontSize: 10.5, fontFamily: 'monospace' }}
                          />
                        </Stack>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {fc.foreignMeta?.university ?? '国外高校'}
                        </Typography>
                      </Stack>
                    </Stack>
                    <Tooltip title="下载附件 4">
                      <IconButton
                        size="small"
                        aria-label={`下载附件 4 ${fc.name}`}
                        disabled={busyKey !== null}
                        onClick={() =>
                          void runExport(key, () =>
                            downloadSingleAttachment4(state.plan, evaluated, idx, identity),
                          )
                        }
                      >
                        {busyKey === key ? (
                          <CircularProgress size={16} />
                        ) : (
                          <DownloadIcon fontSize="small" />
                        )}
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>

          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Button
              size="small"
              variant="text"
              color="inherit"
              onClick={() => void runExport('json', () => downloadPlanJsonOnly(state.plan, evaluated))}
              sx={{ color: 'text.secondary', px: 0.75 }}
            >
              JSON 备份
            </Button>
            <Stack direction="row" alignItems="center" spacing={0.6}>
              <Typography variant="caption" color="text.secondary">
                未填项文档标亮
              </Typography>
              <Chip size="small" label={ph('generic')} sx={PLACEHOLDER_CHIP_SX} />
            </Stack>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
};
