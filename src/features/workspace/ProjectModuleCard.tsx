import React, { lazy, Suspense, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { PlusIcon, SyllabusDocIcon, TrashIcon } from '../../components/AppIcons';
import { resolveProjectSemester } from '../../data/attachment3Presets';
import { loadProjectDetailDialog } from '../../services/prefetchManager';
import { useAdvisor } from '../../store/AdvisorContext';
import { CARD_CONTENT_SX } from '../../theme/layout';
import { CommitSlider } from '../../components/CommitSlider';
import { InfoTooltip } from '../../components/InfoTooltip';
import { PROJECT_SEMESTERS, SEMESTER_LABELS } from '../../types/advisor';
import type { ProjectEntry, ProjectSemesterCode } from '../../types/advisor';

const ProjectDetailDialog = lazy(() =>
  loadProjectDetailDialog().then((m) => ({ default: m.ProjectDetailDialog })),
);

const PROJECT_CREDIT_MARKS = [
  { value: 2, label: '2cr' },
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5' },
  { value: 6, label: '6cr' },
];

const ProjectItemRow: React.FC<{
  project: ProjectEntry;
  index: number;
  canRemove: boolean;
  onOpenDetail: () => void;
}> = React.memo(({ project, index, canRemove, onOpenDetail }) => {
  const { dispatch } = useAdvisor();
  const [draftCredits, setDraftCredits] = useState<number | null>(null);
  const shownCredits = draftCredits ?? project.credits;
  const activeSem = resolveProjectSemester(project, index);

  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 1.3, sm: 1.5 }, borderRadius: 2, bgcolor: 'background.default', minWidth: 0, width: '100%' }}
    >
      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.6, minWidth: 0 }}>
        <Chip
          size="small"
          label={`#${index + 1}`}
          color="success"
          variant="outlined"
          sx={{ fontFamily: 'monospace', height: 22, flexShrink: 0 }}
        />
        <TextField
          size="small"
          fullWidth
          variant="standard"
          placeholder="课题名称"
          value={project.title}
          onChange={(e) =>
            dispatch({ type: 'UPDATE_PROJECT', id: project.id, patch: { title: e.target.value } })
          }
          sx={{ minWidth: 0 }}
          InputProps={{ sx: { fontSize: { xs: 13, sm: 14 }, fontWeight: 600 } }}
        />
        <Select
          size="small"
          variant="standard"
          disableUnderline
          value={activeSem}
          inputProps={{ 'aria-label': `课题 ${index + 1} 学期` }}
          onChange={(e) =>
            dispatch({
              type: 'UPDATE_PROJECT',
              id: project.id,
              patch: { sem: e.target.value as ProjectSemesterCode },
            })
          }
          sx={{
            fontSize: 12.5,
            color: 'text.secondary',
            flexShrink: 0,
            '& .MuiSelect-select': { py: 0.2, pr: '18px !important' },
          }}
        >
          {PROJECT_SEMESTERS.map((s) => (
            <MenuItem key={s} value={s} sx={{ fontSize: 12.5 }}>
              {SEMESTER_LABELS[s]}
            </MenuItem>
          ))}
        </Select>
        <Tooltip title="编辑附件 3 任务书">
          <IconButton
            size="small"
            aria-label={`编辑课题 ${index + 1} 任务书`}
            onClick={onOpenDetail}
            onPointerEnter={() => { void loadProjectDetailDialog(); }}
            sx={{ minWidth: 32, minHeight: 32, flexShrink: 0, color: 'text.secondary' }}
          >
            <SyllabusDocIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        {!canRemove ? (
          <InfoTooltip title="至少保留 1 项">
            <span>
              <IconButton
                size="small"
                color="error"
                aria-label="删除项目"
                disabled
                sx={{ minWidth: 32, minHeight: 32, flexShrink: 0 }}
              >
                <TrashIcon fontSize="small" />
              </IconButton>
            </span>
          </InfoTooltip>
        ) : (
          <Tooltip title="删除">
            <IconButton
              size="small"
              color="error"
              aria-label="删除项目"
              onClick={() => dispatch({ type: 'REMOVE_PROJECT', id: project.id })}
              sx={{ minWidth: 32, minHeight: 32, flexShrink: 0 }}
            >
              <TrashIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>

      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ minWidth: 0 }}>
        <Box sx={{ flex: 1, minWidth: 0, px: 1.2 }}>
          <CommitSlider
            size="small"
            color="success"
            value={project.credits}
            min={2}
            max={6}
            step={1}
            marks={PROJECT_CREDIT_MARKS}
            onDraftChange={setDraftCredits}
            onCommit={(credits) => {
              setDraftCredits(null);
              dispatch({ type: 'UPDATE_PROJECT', id: project.id, patch: { credits } });
            }}
            sx={{
              mb: 1.3,
              mt: 0.4,
              '& .MuiSlider-markLabel': { fontSize: 11, top: 24 },
            }}
          />
        </Box>
        <Chip
          size="small"
          variant="outlined"
          color="success"
          label={`${shownCredits} cr · ${shownCredits * 24}h`}
          sx={{ fontFamily: 'monospace', fontWeight: 700, height: 22, fontSize: 11, flexShrink: 0, mb: 1.1 }}
        />
      </Stack>
    </Paper>
  );
});

export const ProjectModuleCard: React.FC = React.memo(() => {
  const { state, evaluated, dispatch } = useAdvisor();
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const editingIndex = editingProjectId
    ? state.plan.projects.findIndex((p) => p.id === editingProjectId)
    : -1;

  return (
    <Card sx={{ minWidth: 0, width: '100%' }}>
      <CardContent sx={CARD_CONTENT_SX}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <Typography variant="subtitle1" sx={{ fontSize: { xs: 15, sm: 16 } }}>
              项目制训练
            </Typography>
            <Chip
              size="small"
              color="success"
              label={`${evaluated.bucketCredits.project} cr`}
              sx={{ fontFamily: 'monospace', fontWeight: 800, height: 24 }}
            />
          </Stack>

          <Tooltip title="新增项目">
            <span>
              <IconButton
                size="small"
                color="success"
                aria-label="新增项目"
                disabled={state.plan.projects.length >= 5}
                onClick={() => dispatch({ type: 'ADD_PROJECT' })}
                sx={{ border: 1, borderColor: 'success.main', borderRadius: 2 }}
              >
                <PlusIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        <Stack spacing={1.2}>
          {state.plan.projects.map((p, idx) => (
            <ProjectItemRow
              key={p.id}
              project={p}
              index={idx}
              canRemove={state.plan.projects.length > 1}
              onOpenDetail={() => setEditingProjectId(p.id)}
            />
          ))}
        </Stack>

        {editingProjectId && editingIndex >= 0 && (
          <Suspense fallback={null}>
            <ProjectDetailDialog
              projectId={editingProjectId}
              projectIndex={editingIndex}
              onClose={() => setEditingProjectId(null)}
            />
          </Suspense>
        )}
      </CardContent>
    </Card>
  );
});
