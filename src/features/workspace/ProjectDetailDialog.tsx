import React, { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { CloseXIcon, ResetCycleIcon } from '../../components/AppIcons';
import {
  buildGuidedProjectDefaults,
  resolveAttachment3Dossier,
} from '../../data/attachment3Presets';
import { useAdvisor } from '../../store/AdvisorContext';
import { useCompactViewport } from '../../theme/layout';
import {
  PROJECT_SEMESTERS,
  SEMESTER_LABELS,
} from '../../types/advisor';
import type {
  ProjectEntry,
  ProjectSemesterCode,
  ProjectStage,
  ProjectTrackType,
} from '../../types/advisor';

export const ProjectDetailDialog: React.FC<{
  projectId: string;
  projectIndex: number;
  onClose: () => void;
}> = ({ projectId, projectIndex, onClose }) => {
  const { state, dispatch } = useAdvisor();
  const isCompact = useCompactViewport();
  const project = state.plan.projects.find((p) => p.id === projectId);

  if (!project) return null;

  return (
    <ProjectDetailDialogInner
      project={project}
      projectIndex={projectIndex}
      isCompact={isCompact}
      onUpdate={(patch) => dispatch({ type: 'UPDATE_PROJECT', id: project.id, patch })}
      onClose={onClose}
    />
  );
};

const ProjectDetailDialogInner: React.FC<{
  project: ProjectEntry;
  projectIndex: number;
  isCompact: boolean;
  onUpdate: (patch: Partial<ProjectEntry>) => void;
  onClose: () => void;
}> = ({ project, projectIndex, isCompact, onUpdate, onClose }) => {
  const resolved = resolveAttachment3Dossier(project, projectIndex);
  const [content, setContent] = useState(resolved.content);
  const [objectives, setObjectives] = useState(resolved.objectives);
  const [resources, setResources] = useState(resolved.resources);
  const [stages, setStages] = useState<ProjectStage[]>(resolved.stages);
  const [expectedOutcomes, setExpectedOutcomes] = useState(resolved.expectedOutcomes);
  const [deliverables, setDeliverables] = useState(resolved.deliverables);
  const [completionCriteria, setCompletionCriteria] = useState(resolved.completionCriteria);

  const applyGuidedTemplate = (
    sem: ProjectSemesterCode = resolved.sem,
    trackType: ProjectTrackType = resolved.trackType,
  ) => {
    const nextDefaults = buildGuidedProjectDefaults(project.title, project.credits, sem, trackType);
    setContent(nextDefaults.content);
    setObjectives(nextDefaults.objectives);
    setResources(nextDefaults.resources);
    setStages(nextDefaults.stages);
    setExpectedOutcomes(nextDefaults.expectedOutcomes);
    setDeliverables(nextDefaults.deliverables);
    setCompletionCriteria(nextDefaults.completionCriteria);
    onUpdate({
      sem,
      trackType,
      content: undefined,
      objectives: undefined,
      resources: undefined,
      stages: undefined,
      expectedOutcomes: undefined,
      deliverables: undefined,
      completionCriteria: undefined,
    });
  };

  return (
    <Dialog open onClose={onClose} fullScreen={isCompact} fullWidth maxWidth="md" scroll="paper">
      <DialogTitle
        component="div"
        sx={{ py: 1.35, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
      >
        <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
          <Typography variant="h6" noWrap>
            附件 3 任务书 · {resolved.title}
          </Typography>
          <Chip
            size="small"
            color="success"
            variant="outlined"
            label={`${resolved.credits} cr · ${resolved.hours}h`}
            sx={{ fontFamily: 'monospace', fontWeight: 700, height: 22 }}
          />
        </Stack>
        <Tooltip title="关闭">
          <IconButton size="small" aria-label="关闭" onClick={onClose}>
            <CloseXIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={1.5}>
          <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, bgcolor: 'background.default' }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
              gap={1}
            >
              <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
                <Select
                  size="small"
                  value={resolved.sem}
                  inputProps={{ 'aria-label': '项目修读学期' }}
                  onChange={(e) => {
                    const nextSem = e.target.value as ProjectSemesterCode;
                    const guided = buildGuidedProjectDefaults(
                      project.title,
                      project.credits,
                      nextSem,
                      resolved.trackType,
                    );
                    const updatedStages = stages.map((st, idx) => ({
                      ...st,
                      period: guided.stages[idx]?.period ?? st.period,
                    }));
                    setStages(updatedStages);
                    onUpdate({
                      sem: nextSem,
                      ...(project.stages ? { stages: updatedStages } : {}),
                    });
                  }}
                  sx={{ minWidth: 108, fontSize: 13 }}
                >
                  {PROJECT_SEMESTERS.map((s) => (
                    <MenuItem key={s} value={s} sx={{ fontSize: 13 }}>
                      {SEMESTER_LABELS[s]}
                    </MenuItem>
                  ))}
                </Select>
                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                  {resolved.period}
                </Typography>
                <Chip size="small" label={resolved.tier.level} sx={{ height: 22, fontSize: 11 }} />
              </Stack>

              <Stack direction="row" alignItems="center" spacing={0.8}>
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  color="success"
                  value={resolved.trackType}
                  onChange={(_, v: ProjectTrackType | null) => {
                    if (!v) return;
                    const guided = buildGuidedProjectDefaults(
                      project.title,
                      project.credits,
                      resolved.sem,
                      v,
                    );
                    if (!project.expectedOutcomes) setExpectedOutcomes(guided.expectedOutcomes);
                    onUpdate({ trackType: v });
                  }}
                >
                  <ToggleButton value="engineering" sx={{ px: 1.1, fontSize: 12 }}>
                    工程/科研类
                  </ToggleButton>
                  <ToggleButton value="paper" sx={{ px: 1.1, fontSize: 12 }}>
                    科研论文类
                  </ToggleButton>
                </ToggleButtonGroup>

                <Tooltip title="按当前学分档位套用附录 A 引导模板">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<ResetCycleIcon fontSize="small" />}
                    onClick={() => applyGuidedTemplate(resolved.sem, resolved.trackType)}
                  >
                    重套模板
                  </Button>
                </Tooltip>
              </Stack>
            </Stack>
          </Paper>

          <TextField
            label="项目内容（来源、拟解决问题与主要任务）"
            multiline
            minRows={3}
            fullWidth
            size="small"
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              onUpdate({ content: e.target.value });
            }}
          />

          <TextField
            label="培养目标（知识 / 能力 / 素养）"
            multiline
            minRows={2}
            fullWidth
            size="small"
            value={objectives}
            onChange={(e) => {
              setObjectives(e.target.value);
              onUpdate({ objectives: e.target.value });
            }}
          />

          <TextField
            label="主要学习资源（文献 / 课程 / 工具 / 平台）"
            multiline
            minRows={2}
            fullWidth
            size="small"
            value={resources}
            onChange={(e) => {
              setResources(e.target.value);
              onUpdate({ resources: e.target.value });
            }}
          />

          <Box>
            <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
              分阶段实施计划（按「{SEMESTER_LABELS[resolved.sem]}」校历自动切分）
            </Typography>
            <Stack spacing={0.85}>
              {stages.map((st, idx) => (
                <Stack key={idx} direction={{ xs: 'column', sm: 'row' }} spacing={0.85} alignItems={{ sm: 'center' }}>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`第${idx + 1}阶段 · ${st.period}`}
                    sx={{ fontFamily: 'monospace', fontSize: 11, flexShrink: 0 }}
                  />
                  <TextField
                    size="small"
                    fullWidth
                    value={st.goal}
                    onChange={(e) => {
                      const next = stages.map((item, sIdx) =>
                        sIdx === idx ? { ...item, goal: e.target.value } : item,
                      );
                      setStages(next);
                      onUpdate({ stages: next });
                    }}
                  />
                </Stack>
              ))}
            </Stack>
          </Box>

          <TextField
            label="1. 预期成果"
            multiline
            minRows={2}
            fullWidth
            size="small"
            value={expectedOutcomes}
            onChange={(e) => {
              setExpectedOutcomes(e.target.value);
              onUpdate({ expectedOutcomes: e.target.value });
            }}
          />

          <TextField
            label="2. 成果提交形式及佐证材料"
            multiline
            minRows={2}
            fullWidth
            size="small"
            value={deliverables}
            onChange={(e) => {
              setDeliverables(e.target.value);
              onUpdate({ deliverables: e.target.value });
            }}
          />

          <TextField
            label="3. 项目完成标准"
            multiline
            minRows={2}
            fullWidth
            size="small"
            value={completionCriteria}
            onChange={(e) => {
              setCompletionCriteria(e.target.value);
              onUpdate({ completionCriteria: e.target.value });
            }}
          />
        </Stack>
      </DialogContent>
    </Dialog>
  );
};
