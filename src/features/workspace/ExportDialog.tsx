import React, { useState } from 'react';
import {
  Alert,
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
  getProjectSemesterPeriod,
  resolveProjectSemester,
} from '../../data/attachment3Presets';
import {
  downloadAllAttachmentsZip,
  downloadPlanJsonOnly,
  downloadSingleAttachment1,
  downloadSingleAttachment3,
  downloadSingleAttachment4,
} from '../../services/export/docxExportBundle';
import { useAdvisor } from '../../store/AdvisorContext';
import { useCompactViewport } from '../../theme/layout';
import { SEMESTER_LABELS } from '../../types/advisor';

export const ExportDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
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
        <Typography variant="h6">导出完整培养方案材料</Typography>
        <Tooltip title="关闭">
          <IconButton size="small" aria-label="关闭" onClick={onClose}>
            <CloseXIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={1.5}>
          <Alert severity="info" sx={{ py: 0.75, fontSize: 12.5 }}>
            生成原生可编辑 <code>.docx</code> 文档（保留学院原表格式）；姓名、学号、导师及签字日期已保留「【待填】」占位符，导出后在 Word / WPS 中补填即可。
          </Alert>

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
              void runExport('zip', () => downloadAllAttachmentsZip(state.plan, evaluated))
            }
            sx={{ minHeight: 44 }}
          >
            一键打包导出全套材料（ZIP）
          </Button>

          <Divider />

          <Stack spacing={0.85}>
            <Paper variant="outlined" sx={{ p: 1.1, borderRadius: 2 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                <Stack direction="row" alignItems="center" spacing={0.85} sx={{ minWidth: 0 }}>
                  <SyllabusDocIcon fontSize="small" color="primary" />
                  <Stack sx={{ minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={700} noWrap>
                      附件 1：人才培养方案定制表
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      含核心课、60 学分专业计划与 150 学分全表（.docx）
                    </Typography>
                  </Stack>
                </Stack>
                <Tooltip title="单独下载附件 1">
                  <IconButton
                    size="small"
                    aria-label="下载附件 1"
                    disabled={busyKey !== null}
                    onClick={() =>
                      void runExport('att1', () => downloadSingleAttachment1(state.plan, evaluated))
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
              const key = `att3-${proj.id}`;
              return (
                <Paper key={proj.id} variant="outlined" sx={{ p: 1.1, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                    <Stack direction="row" alignItems="center" spacing={0.85} sx={{ minWidth: 0 }}>
                      <SyllabusDocIcon fontSize="small" color="success" />
                      <Stack sx={{ minWidth: 0 }}>
                        <Stack direction="row" alignItems="center" spacing={0.6}>
                          <Typography variant="body2" fontWeight={700} noWrap>
                            附件 3：{proj.title || `专项课题${idx + 1}`}
                          </Typography>
                          <Chip
                            size="small"
                            color="success"
                            variant="outlined"
                            label={`${proj.credits} cr · ${SEMESTER_LABELS[sem]}`}
                            sx={{ height: 18, fontSize: 10.5, fontFamily: 'monospace' }}
                          />
                        </Stack>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          项目制训练任务书 + 附录 A（{getProjectSemesterPeriod(sem)}）
                        </Typography>
                      </Stack>
                    </Stack>
                    <Tooltip title="单独下载该附件 3">
                      <IconButton
                        size="small"
                        aria-label={`下载附件 3 ${proj.title || idx + 1}`}
                        disabled={busyKey !== null}
                        onClick={() =>
                          void runExport(key, () => downloadSingleAttachment3(state.plan, idx))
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
                <Paper key={fc.id} variant="outlined" sx={{ p: 1.1, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                    <Stack direction="row" alignItems="center" spacing={0.85} sx={{ minWidth: 0 }}>
                      <SyllabusDocIcon fontSize="small" color="secondary" />
                      <Stack sx={{ minWidth: 0 }}>
                        <Stack direction="row" alignItems="center" spacing={0.6}>
                          <Typography variant="body2" fontWeight={700} noWrap>
                            附件 4：{fc.name}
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
                          {fc.foreignMeta?.university ?? '国外高校'} · 七部分课程教学大纲（.docx）
                        </Typography>
                      </Stack>
                    </Stack>
                    <Tooltip title="单独下载该附件 4">
                      <IconButton
                        size="small"
                        aria-label={`下载附件 4 ${fc.name}`}
                        disabled={busyKey !== null}
                        onClick={() =>
                          void runExport(key, () =>
                            downloadSingleAttachment4(state.plan, evaluated, idx),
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

          <Button
            size="small"
            variant="text"
            color="inherit"
            onClick={() => void runExport('json', () => downloadPlanJsonOnly(state.plan, evaluated))}
            sx={{ alignSelf: 'flex-start', color: 'text.secondary' }}
          >
            仅导出 JSON 数据备份
          </Button>
        </Stack>
      </DialogContent>
    </Dialog>
  );
};
