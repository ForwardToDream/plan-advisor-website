import React from 'react';
import {
  Box,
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
  resolveProjectSemester,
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
      key={project.id}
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
  const sem = resolveProjectSemester(project, projectIndex);
  const trackType: ProjectTrackType = project.trackType ?? 'engineering';
  const defaults = buildGuidedProjectDefaults(project.title, project.credits, sem, trackType);
  const displayTitle = project.title || `专项课题${projectIndex + 1}`;

  // Use nullish coalescing so clearing an input mid-edit stays editable while untouched fields react live to sem/track/credit changes.
  const content = project.content ?? defaults.content;
  const objectives = project.objectives ?? defaults.objectives;
  const resources = project.resources ?? defaults.resources;
  const stages = project.stages && project.stages.length > 0 ? project.stages : defaults.stages;
  const expectedOutcomes = project.expectedOutcomes ?? defaults.expectedOutcomes;
  const deliverables = project.deliverables ?? defaults.deliverables;
  const completionCriteria = project.completionCriteria ?? defaults.completionCriteria;

  const applyGuidedTemplate = (
    nextSem: ProjectSemesterCode = sem,
    nextTrack: ProjectTrackType = trackType,
  ) => {
    onUpdate({
      sem: nextSem,
      trackType: nextTrack,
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
            {displayTitle}
          </Typography>
          <Chip
            size="small"
            color="success"
            variant="outlined"
            label={`${project.credits} cr · ${defaults.tier.hours}h`}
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
                  value={sem}
                  inputProps={{ 'aria-label': '项目修读学期' }}
                  onChange={(e) => {
                    const nextSem = e.target.value as ProjectSemesterCode;
                    const nextDefaults = buildGuidedProjectDefaults(
                      project.title,
                      project.credits,
                      nextSem,
                      trackType,
                    );
                    const updatedStages = project.stages
                      ? project.stages.map((st, idx) => ({
                          ...st,
                          period: nextDefaults.stages[idx]?.period ?? st.period,
                        }))
                      : undefined;
                    onUpdate({
                      sem: nextSem,
                      ...(updatedStages ? { stages: updatedStages } : {}),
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
                  {defaults.period}
                </Typography>
                <Chip size="small" label={defaults.tier.level} sx={{ height: 22, fontSize: 11 }} />
              </Stack>

              <Stack direction="row" alignItems="center" spacing={0.8}>
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  color="success"
                  value={trackType}
                  onChange={(_, v: ProjectTrackType | null) => {
                    if (!v) return;
                    onUpdate({ trackType: v });
                  }}
                >
                  <ToggleButton value="engineering" sx={{ px: 1.1, fontSize: 12 }}>
                    工程科研
                  </ToggleButton>
                  <ToggleButton value="paper" sx={{ px: 1.1, fontSize: 12 }}>
                    科研论文
                  </ToggleButton>
                </ToggleButtonGroup>

                <Tooltip title="重置为默认模板">
                  <IconButton
                    size="small"
                    aria-label="重置为默认模板"
                    onClick={() => applyGuidedTemplate(sem, trackType)}
                    sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}
                  >
                    <ResetCycleIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>
          </Paper>

          <TextField
            label="项目内容"
            multiline
            minRows={3}
            fullWidth
            size="small"
            value={content}
            onChange={(e) => onUpdate({ content: e.target.value })}
          />

          <TextField
            label="培养目标"
            multiline
            minRows={2}
            fullWidth
            size="small"
            value={objectives}
            onChange={(e) => onUpdate({ objectives: e.target.value })}
          />

          <TextField
            label="学习资源"
            multiline
            minRows={2}
            fullWidth
            size="small"
            value={resources}
            onChange={(e) => onUpdate({ resources: e.target.value })}
          />

          <Box>
            <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
              阶段计划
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
                      onUpdate({ stages: next });
                    }}
                  />
                </Stack>
              ))}
            </Stack>
          </Box>

          <TextField
            label="预期成果"
            multiline
            minRows={2}
            fullWidth
            size="small"
            value={expectedOutcomes}
            onChange={(e) => onUpdate({ expectedOutcomes: e.target.value })}
          />

          <TextField
            label="成果提交"
            multiline
            minRows={2}
            fullWidth
            size="small"
            value={deliverables}
            onChange={(e) => onUpdate({ deliverables: e.target.value })}
          />

          <TextField
            label="完成标准"
            multiline
            minRows={2}
            fullWidth
            size="small"
            value={completionCriteria}
            onChange={(e) => onUpdate({ completionCriteria: e.target.value })}
          />
        </Stack>
      </DialogContent>
    </Dialog>
  );
};
