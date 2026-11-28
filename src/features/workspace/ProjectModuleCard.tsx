import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import { useAdvisor } from '../../store/AdvisorContext';
import { CARD_CONTENT_SX } from '../../theme/layout';
import { CommitSlider } from '../../components/CommitSlider';
import { InfoTooltip } from '../../components/InfoTooltip';
import type { ProjectEntry } from '../../types/advisor';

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
}> = React.memo(({ project, index, canRemove }) => {
  const { dispatch } = useAdvisor();
  const [draftCredits, setDraftCredits] = useState<number | null>(null);
  const shownCredits = draftCredits ?? project.credits;

  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 1.3, sm: 1.5 }, borderRadius: 2, bgcolor: 'background.default', minWidth: 0, width: '100%' }}
    >
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.6, minWidth: 0 }}>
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
        {!canRemove ? (
          <InfoTooltip title="至少保留 1 项">
            <span>
              <IconButton
                size="small"
                color="error"
                aria-label="删除项目"
                disabled
                sx={{ minWidth: 36, minHeight: 36, flexShrink: 0 }}
              >
                <DeleteOutlineRoundedIcon fontSize="small" />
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
              sx={{ minWidth: 36, minHeight: 36, flexShrink: 0 }}
            >
              <DeleteOutlineRoundedIcon fontSize="small" />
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
                <AddRoundedIcon fontSize="small" />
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
            />
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
});
