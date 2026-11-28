import React, { lazy, Suspense, useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';

import { useAdvisor } from '../../store/AdvisorContext';
import { loadSchoolCourseDialog } from '../../services/prefetchManager';
import { getFutureImTagStyles } from '../../theme/advisorTheme';
import { CARD_CONTENT_SX, useCompactViewport } from '../../theme/layout';
import { SEMESTER_LABELS } from '../../types/advisor';
import type { ForeignEntry, SemesterCode, SolvedCourse } from '../../types/advisor';
import { CORE_RAINBOW_GRADIENT } from '../../components/CrownIcon';
import { SchoolSemesterTable } from './focus/SchoolSemesterTable';

const SchoolCourseDialog = lazy(() =>
  loadSchoolCourseDialog().then((m) => ({ default: m.SchoolCourseDialog })),
);

const DialogLoadingFallback: React.FC<{ title?: string }> = ({ title = '加载中…' }) => {
  const isCompact = useCompactViewport();
  return (
    <Dialog open fullScreen={isCompact} fullWidth maxWidth="md">
      <DialogTitle component="div" sx={{ py: 1.35 }}>
        <Typography variant="h6" noWrap>{title}</Typography>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.25} role="status" aria-label="加载弹窗内容">
          <Skeleton variant="text" width="45%" height={28} />
          <Skeleton variant="rounded" height={72} />
          <Skeleton variant="rounded" height={96} />
        </Stack>
      </DialogContent>
    </Dialog>
  );
};

const SEMESTER_CODES = Object.keys(SEMESTER_LABELS) as SemesterCode[];
const ALWAYS_VISIBLE_SCHOOL_SEMESTERS = new Set<SemesterCode>(['2-2', '2-3', '3-1', '3-2', '3-3', '4-1']);

type CourseDialogTarget = {
  code?: string;
  semester?: SemesterCode;
  foreignId?: string;
  customForeign?: ForeignEntry;
};

/** Unified schedule table for all selected school courses (including user-marked core crowns) and foreign courses. */
export const FocusCoursesCard: React.FC = React.memo(() => {
  const { state, evaluated, dispatch } = useAdvisor();
  const [courseDialog, setCourseDialog] = useState<CourseDialogTarget | null>(null);

  const rawForeignById = useMemo(
    () => new Map(state.plan.foreignCourses.map((f) => [f.id, f])),
    [state.plan.foreignCourses],
  );

  const courseSemesterGroups = useMemo(() => {
    const selectedCourses = evaluated.courses.filter(
      (c) => c.bucket === 'core' || c.bucket === 'school_focus' || c.bucket === 'foreign_new',
    );
    return SEMESTER_CODES.map((semester) => ({
      semester,
      label: SEMESTER_LABELS[semester],
      courses: selectedCourses.filter((course) => course.sem === semester),
    })).filter(({ semester, courses }) => ALWAYS_VISIBLE_SCHOOL_SEMESTERS.has(semester) || courses.length > 0);
  }, [evaluated.courses]);

  const combinedCr = Number(
    (
      evaluated.bucketCredits.core +
      evaluated.bucketCredits.school_focus +
      evaluated.bucketCredits.foreign_new
    ).toFixed(2),
  );

  const handleOpenCourse = (course: SolvedCourse, semester: SemesterCode) => {
    if (course.bucket === 'foreign_new') {
      const raw = rawForeignById.get(course.id);
      if (raw?.catalogId) {
        setCourseDialog({ foreignId: raw.catalogId });
      } else if (raw) {
        setCourseDialog({ customForeign: raw });
      }
      return;
    }
    setCourseDialog({ code: course.code, semester });
  };

  const handleRemoveCourse = (course: SolvedCourse) => {
    if (course.bucket === 'foreign_new') {
      dispatch({ type: 'REMOVE_FOREIGN', id: course.id });
      return;
    }
    dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code: course.code });
  };

  return (
    <Card sx={{ minWidth: 0, width: '100%' }}>
      <CardContent sx={CARD_CONTENT_SX}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap={1}
          sx={{ mb: 1.5 }}
        >
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <Typography variant="subtitle1" sx={{ fontSize: { xs: 15, sm: 16 } }}>
              课程模块
            </Typography>
            <Chip
              size="small"
              color="info"
              label={`${combinedCr} cr`}
              sx={{ fontFamily: 'monospace', fontWeight: 800, height: 24, maxWidth: '100%' }}
            />
          </Stack>

          <Tooltip title="补齐 60 学分">
            <IconButton
              size="small"
              aria-label="补齐 60 学分"
              onClick={() => dispatch({ type: 'AUTO_BALANCE_60' })}
              sx={{
                border: 1,
                borderColor: evaluated.isExact60 ? 'primary.main' : 'warning.main',
                bgcolor: evaluated.isExact60 ? 'transparent' : 'warning.main',
                color: evaluated.isExact60 ? 'primary.main' : 'warning.contrastText',
                borderRadius: 2,
                '&:hover': {
                  bgcolor: evaluated.isExact60 ? 'action.hover' : 'warning.dark',
                },
              }}
            >
              <AutoFixHighRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>

        <SchoolSemesterTable
          groups={courseSemesterGroups}
          themeMode={state.themeMode}
          onOpenCourse={handleOpenCourse}
          onAddCourse={(semester) => setCourseDialog({ semester })}
          onRemoveCourse={handleRemoveCourse}
        />

        <Stack direction="row" alignItems="center" spacing={0.6} flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
          {(['required', 'elective'] as const).map((tag) => {
            const st = getFutureImTagStyles(tag, state.themeMode)!;
            return (
              <Chip
                key={tag}
                size="small"
                variant="outlined"
                label={st.fullLabel}
                sx={{
                  height: 20,
                  fontSize: 10.5,
                  bgcolor: st.bgcolor,
                  borderColor: st.borderColor,
                  color: st.textColor,
                }}
              />
            );
          })}
          <Chip
            size="small"
            variant="outlined"
            color="secondary"
            label="国外课"
            sx={{ height: 20, fontSize: 10.5 }}
          />
          <Chip
            size="small"
            variant="outlined"
            label={
              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.55 }}>
                <Box
                  component="span"
                  aria-hidden="true"
                  sx={{
                    width: 4,
                    height: 11,
                    borderRadius: '2px',
                    background: CORE_RAINBOW_GRADIENT,
                    flexShrink: 0,
                  }}
                />
                核心课
              </Box>
            }
            sx={{ height: 20, fontSize: 10.5, '& .MuiChip-label': { px: 0.85 } }}
          />
        </Stack>

        {courseDialog && (
          <Suspense
            fallback={
              <DialogLoadingFallback
                title={courseDialog.code || courseDialog.foreignId || courseDialog.customForeign ? '课程详情' : '选择课程'}
              />
            }
          >
            <SchoolCourseDialog
              initialCode={courseDialog.code}
              initialSemester={courseDialog.semester}
              initialForeignId={courseDialog.foreignId}
              initialCustomForeign={courseDialog.customForeign}
              onClose={() => setCourseDialog(null)}
            />
          </Suspense>
        )}
      </CardContent>
    </Card>
  );
});
