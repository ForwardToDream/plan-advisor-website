import React, { useState } from 'react';
import {
  Box,
  Chip,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';

import { useAdvisor } from '../../../store/AdvisorContext';
import { preloadForeignCourseDialog } from '../../../services/prefetchManager';
import { CommitSlider } from '../../../components/CommitSlider';
import { SELECTABLE_SEMESTERS, SEMESTER_LABELS } from '../../../types/advisor';
import type { ForeignEntry, SemesterCode, SolvedCourse } from '../../../types/advisor';

export const ForeignCourseCardItem: React.FC<{
  course: SolvedCourse;
  rawEntry: ForeignEntry | undefined;
  onOpen: (target: { catalogId?: string; customEntry?: ForeignEntry }) => void;
}> = React.memo(({ course, rawEntry, onOpen }) => {
  const { dispatch } = useAdvisor();
  const [draftCredits, setDraftCredits] = useState<number | null>(null);
  const shownCredits = draftCredits ?? course.credits;

  return (
    <Paper
      variant="outlined"
      onClick={() => onOpen(rawEntry?.catalogId ? { catalogId: rawEntry.catalogId } : { customEntry: rawEntry })}
      onPointerEnter={preloadForeignCourseDialog}
      onFocus={preloadForeignCourseDialog}
      onTouchStart={preloadForeignCourseDialog}
      sx={{
        display: 'grid',
        gridTemplateAreas: {
          xs: '"title title remove" "details credits credits"',
          sm: '"title credits remove" "details credits remove"',
        },
        gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) 32px',
        alignItems: 'center',
        columnGap: 0.75,
        rowGap: { xs: 0.2, sm: 0.55 },
        flex: '1 1 300px',
        minWidth: 0,
        px: { xs: 1.15, sm: 1.4 },
        py: { xs: 0.65, sm: 1.15 },
        borderRadius: 2,
        bgcolor: 'background.default',
        cursor: 'pointer',
        '&:hover': { borderColor: 'secondary.main' },
      }}
    >
      <Stack direction="row" alignItems="center" spacing={0.75} sx={{ gridArea: 'title', minWidth: 0 }}>
        {course.foreignMeta?.university && (
          <Chip
            size="small"
            label={course.foreignMeta.university}
            title={course.foreignMeta.university}
            color="secondary"
            variant="outlined"
            sx={{ height: 19, fontSize: 10.5, flexShrink: 0, maxWidth: 86 }}
          />
        )}
        <Typography variant="body2" fontWeight={700} sx={{ minWidth: 0, overflowWrap: 'anywhere', lineHeight: 1.25 }}>
          {course.name}
        </Typography>
      </Stack>

      <Stack
        direction="row"
        alignItems="center"
        gap={0.7}
        onClick={(e) => e.stopPropagation()}
        sx={{ gridArea: 'credits', minWidth: 0 }}
      >
        <CommitSlider
          size="small"
          color="secondary"
          aria-label={`${course.name}学分`}
          getAriaValueText={(value) => `${value} 学分`}
          value={course.credits}
          min={2}
          max={3}
          step={0.5}
          marks
          valueLabelDisplay="auto"
          onDraftChange={setDraftCredits}
          onCommit={(credits) => {
            setDraftCredits(null);
            dispatch({ type: 'UPDATE_FOREIGN', id: course.id, patch: { credits } });
          }}
          sx={{ flex: 1, minWidth: 0, mx: 0.4 }}
        />
        <Typography variant="caption" noWrap fontFamily="monospace" fontWeight={700} color="secondary.main">
          {shownCredits}cr · {Math.round(shownCredits * 16)}h
        </Typography>
      </Stack>

      <IconButton
        size="small"
        color="error"
        aria-label={`移除${course.name}`}
        onClick={(e) => {
          e.stopPropagation();
          dispatch({ type: 'REMOVE_FOREIGN', id: course.id });
        }}
        sx={{ gridArea: 'remove', justifySelf: 'end', minWidth: 32, minHeight: 32 }}
      >
        <DeleteOutlineRoundedIcon fontSize="small" />
      </IconButton>

      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.5} sx={{ gridArea: 'details' }}>
        <Box
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          sx={{ display: 'inline-flex', alignItems: 'center' }}
        >
          <Select
            size="small"
            variant="standard"
            disableUnderline
            value={course.sem}
            inputProps={{ 'aria-label': `${course.name}学期` }}
            onChange={(e) =>
              dispatch({
                type: 'UPDATE_FOREIGN',
                id: course.id,
                patch: { sem: e.target.value as SemesterCode },
              })
            }
            sx={{
              fontSize: 12,
              color: 'text.secondary',
              '& .MuiSelect-select': { py: 0, pr: '20px !important' },
            }}
          >
            {SELECTABLE_SEMESTERS.map((sem) => (
              <MenuItem key={sem} value={sem} sx={{ fontSize: 13 }}>
                {SEMESTER_LABELS[sem]}
              </MenuItem>
            ))}
          </Select>
        </Box>
        {course.foreignMeta?.url && (
          <Tooltip title="课程主页">
            <IconButton
              component="a"
              href={course.foreignMeta.url}
              target="_blank"
              rel="noreferrer"
              size="small"
              aria-label={`${course.name} 课程主页`}
              onClick={(e) => e.stopPropagation()}
              sx={{ p: 0.25 }}
            >
              <OpenInNewRoundedIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </Tooltip>
        )}
      </Stack>
    </Paper>
  );
});
