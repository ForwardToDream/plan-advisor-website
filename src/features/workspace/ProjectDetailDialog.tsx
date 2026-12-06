import React, { useRef } from 'react';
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
  HighlightedPlaceholderText,
  PLACEHOLDER_CHIP_SX,
  PlaceholderTextField,
} from '../../components/PlaceholderTextField';
import {
  buildGuidedProjectDefaults,
  resolveProjectSemester,
} from '../../data/attachment3Presets';
import {
  countPlaceholders,
  findNextPlaceholderRange,
  findPlaceholderRanges,
} from '../../services/placeholderUtils';
import { defaultProjectTitle } from '../../services/smartSolver';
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
  const displayTitle = project.title || defaultProjectTitle(projectIndex + 1);

  // Use nullish coalescing so clearing an input mid-edit stays editable while untouched fields react live to sem/track/credit changes.
  const content = project.content ?? defaults.content;
  const objectives = project.objectives ?? defaults.objectives;
  const resources = project.resources ?? defaults.resources;
  const stages = project.stages && project.stages.length > 0 ? project.stages : defaults.stages;
  const expectedOutcomes = project.expectedOutcomes ?? defaults.expectedOutcomes;
  const deliverables = project.deliverables ?? defaults.deliverables;
  const completionCriteria = project.completionCriteria ?? defaults.completionCriteria;

  const contentRef = useRef<HTMLTextAreaElement | null>(null);
  const objectivesRef = useRef<HTMLTextAreaElement | null>(null);
  const resourcesRef = useRef<HTMLTextAreaElement | null>(null);
  const outcomesRef = useRef<HTMLTextAreaElement | null>(null);
  const deliverablesRef = useRef<HTMLTextAreaElement | null>(null);
  const criteriaRef = useRef<HTMLTextAreaElement | null>(null);

  const orderedFields = [
    { ref: contentRef, value: content },
    { ref: objectivesRef, value: objectives },
    { ref: resourcesRef, value: resources },
    { ref: outcomesRef, value: expectedOutcomes },
    { ref: deliverablesRef, value: deliverables },
    { ref: criteriaRef, value: completionCriteria },
  ];

  const focusFieldPlaceholder = (fieldIdx: number, pick: 'first' | 'last'): boolean => {
    const field = orderedFields[fieldIdx];
    const el = field?.ref.current;
    if (!el) return false;
    const ranges = findPlaceholderRanges(field.value);
    if (ranges.length === 0) return false;
    const range = pick === 'first' ? ranges[0] : ranges[ranges.length - 1];
    el.focus();
    el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    el.setSelectionRange(range.start, range.end);
    return true;
  };

  const jumpAcrossFields = (fromIdx: number, direction: 'next' | 'prev'): boolean => {
    const total = orderedFields.length;
    const step = direction === 'next' ? 1 : -1;
    for (let offset = 1; offset <= total; offset += 1) {
      const idx = (fromIdx + step * offset + total) % total;
      if (focusFieldPlaceholder(idx, direction === 'next' ? 'first' : 'last')) {
        return true;
      }
    }
    return false;
  };

  const jumpToNextPlaceholderFromBadge = () => {
    const active = document.activeElement;
    const activeIdx = orderedFields.findIndex((f) => f.ref.current === active);
    if (activeIdx !== -1) {
      const el = orderedFields[activeIdx].ref.current!;
      const inCurrent = findNextPlaceholderRange(orderedFields[activeIdx].value, el.selectionEnd ?? 0, false);
      if (inCurrent) {
        el.focus();
        el.setSelectionRange(inCurrent.start, inCurrent.end);
        return;
      }
      jumpAcrossFields(activeIdx, 'next');
      return;
    }
    jumpAcrossFields(-1, 'next');
  };

  const pendingPlaceholderCount = countPlaceholders([
    displayTitle,
    content,
    objectives,
    resources,
    expectedOutcomes,
    deliverables,
    completionCriteria,
    ...stages.map((s) => s.goal),
  ]);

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
            <HighlightedPlaceholderText text={displayTitle} />
          </Typography>
          <Chip
            size="small"
            color="success"
            variant="outlined"
            label={`${project.credits} cr · ${defaults.tier.hours}h`}
            sx={{ fontFamily: 'monospace', fontWeight: 700, height: 22 }}
          />
          {pendingPlaceholderCount > 0 && (
            <Tooltip title="跳至下一处待填（编辑时可按 Tab）">
              <Chip
                size="small"
                clickable
                label={`待填 ${pendingPlaceholderCount}`}
                onClick={jumpToNextPlaceholderFromBadge}
                sx={PLACEHOLDER_CHIP_SX}
              />
            </Tooltip>
          )}
        </Stack>
        <Tooltip title="关闭">
          <IconButton size="small" aria-label="关闭" onClick={onClose}>
            <CloseXIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </DialogTitle>

      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}>
        <Stack spacing={2.35}>
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'background.default' }}>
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

          <PlaceholderTextField
            label="项目内容"
            minRows={3}
            value={content}
            inputRef={contentRef}
            onTabJump={(dir) => jumpAcrossFields(0, dir)}
            onChange={(next) => onUpdate({ content: next })}
          />

          <PlaceholderTextField
            label="培养目标"
            minRows={2}
            value={objectives}
            inputRef={objectivesRef}
            onTabJump={(dir) => jumpAcrossFields(1, dir)}
            onChange={(next) => onUpdate({ objectives: next })}
          />

          <PlaceholderTextField
            label="学习资源"
            minRows={2}
            value={resources}
            inputRef={resourcesRef}
            onTabJump={(dir) => jumpAcrossFields(2, dir)}
            onChange={(next) => onUpdate({ resources: next })}
          />

          <Box sx={{ pt: 0.25 }}>
            <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ display: 'block', mb: 1.1 }}>
              阶段计划
            </Typography>
            <Stack spacing={1.25}>
              {stages.map((st, idx) => (
                <Stack key={idx} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'flex-start' }}>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`第${idx + 1}阶段 · ${st.period}`}
                    sx={{ fontFamily: 'monospace', fontSize: 11, flexShrink: 0, mt: { sm: 0.8 } }}
                  />
                  <TextField
                    size="small"
                    fullWidth
                    multiline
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

          <PlaceholderTextField
            label="预期成果"
            minRows={2}
            value={expectedOutcomes}
            inputRef={outcomesRef}
            onTabJump={(dir) => jumpAcrossFields(3, dir)}
            onChange={(next) => onUpdate({ expectedOutcomes: next })}
          />

          <PlaceholderTextField
            label="成果提交"
            minRows={2}
            value={deliverables}
            inputRef={deliverablesRef}
            onTabJump={(dir) => jumpAcrossFields(4, dir)}
            onChange={(next) => onUpdate({ deliverables: next })}
          />

          <PlaceholderTextField
            label="完成标准"
            minRows={2}
            value={completionCriteria}
            inputRef={criteriaRef}
            onTabJump={(dir) => jumpAcrossFields(5, dir)}
            onChange={(next) => onUpdate({ completionCriteria: next })}
          />
        </Stack>
      </DialogContent>
    </Dialog>
  );
};
