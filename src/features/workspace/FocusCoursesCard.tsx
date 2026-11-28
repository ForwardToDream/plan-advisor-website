import React, { lazy, Suspense, useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';

import { useAdvisor } from '../../store/AdvisorContext';
import {
  loadForeignCourseDialog,
  loadSchoolCourseDialog,
  preloadForeignCourseDialog,
} from '../../services/prefetchManager';
import { getFutureImTagStyles } from '../../theme/advisorTheme';
import { CARD_CONTENT_SX, useCompactViewport } from '../../theme/layout';
import { SEMESTER_LABELS } from '../../types/advisor';
import type { ForeignEntry, SemesterCode } from '../../types/advisor';
import { ForeignCourseCardItem } from './focus/ForeignCourseCardItem';
import { SchoolSemesterTable } from './focus/SchoolSemesterTable';

const ForeignCourseDialog = lazy(() =>
  loadForeignCourseDialog().then((m) => ({ default: m.ForeignCourseDialog })),
);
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

export const FocusCoursesCard: React.FC = React.memo(() => {
  const { state, evaluated, dispatch } = useAdvisor();
  const [foreignDialog, setForeignDialog] = useState<{
    catalogId?: string;
    customEntry?: ForeignEntry;
  } | null>(null);
  const [schoolDialog, setSchoolDialog] = useState<{ code?: string; semester?: SemesterCode } | null>(null);

  const rawForeignById = useMemo(
    () => new Map(state.plan.foreignCourses.map((f) => [f.id, f])),
    [state.plan.foreignCourses],
  );

  const schoolSemesterGroups = useMemo(() => {
    const selectedSchool = evaluated.courses.filter((c) => c.bucket === 'school_focus');
    return SEMESTER_CODES.map((semester) => ({
      semester,
      label: SEMESTER_LABELS[semester],
      courses: selectedSchool.filter((course) => course.sem === semester),
    })).filter(({ semester, courses }) => ALWAYS_VISIBLE_SCHOOL_SEMESTERS.has(semester) || courses.length > 0);
  }, [evaluated.courses]);

  const selectedForeign = useMemo(
    () => evaluated.courses.filter((c) => c.bucket === 'foreign_new'),
    [evaluated.courses],
  );

  const foreignCr = evaluated.bucketCredits.foreign_new;
  const schoolCr = evaluated.bucketCredits.school_focus;
  const combinedCr = Number((foreignCr + schoolCr).toFixed(2));

  return (
    <Card sx={{ minWidth: 0, width: '100%' }}>
      <CardContent sx={CARD_CONTENT_SX}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap={1}
          sx={{ mb: 1.6 }}
        >
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <Typography variant="subtitle1" sx={{ fontSize: { xs: 15, sm: 16 } }}>
              个性化课程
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

        <Box component="section" aria-label="国外课" sx={{ mb: 1.6 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.8} sx={{ mb: 1 }}>
            <Typography variant="caption" fontWeight={700} color="secondary.main">
              国外课 · {foreignCr} cr
            </Typography>
            <Tooltip title="添加国外课">
              <IconButton
                size="small"
                color="secondary"
                aria-label="添加国外课"
                onClick={() => setForeignDialog({})}
                onPointerEnter={preloadForeignCourseDialog}
                onFocus={preloadForeignCourseDialog}
                onTouchStart={preloadForeignCourseDialog}
                sx={{
                  width: 28,
                  height: 26,
                  border: 1,
                  borderStyle: 'dashed',
                  borderColor: 'secondary.main',
                  borderRadius: 1.5,
                }}
              >
                <AddRoundedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          </Stack>

          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: selectedForeign.length > 0 ? 1 : 0 }}>
            {selectedForeign.map((f) => (
              <ForeignCourseCardItem
                key={f.id}
                course={f}
                rawEntry={rawForeignById.get(f.id)}
                onOpen={setForeignDialog}
              />
            ))}
          </Stack>
        </Box>

        <Divider sx={{ my: 1.4 }} />

        <Box>
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.8} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
            <Typography variant="caption" fontWeight={700} color="primary.main">
              校内课 · {schoolCr} cr
            </Typography>
            <Stack direction="row" alignItems="center" spacing={0.6} flexWrap="wrap" useFlexGap>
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
            </Stack>
          </Stack>

          <SchoolSemesterTable
            groups={schoolSemesterGroups}
            themeMode={state.themeMode}
            customSchoolCourses={state.plan.customSchoolCourses}
            onOpenCourse={(code, semester) => setSchoolDialog({ code, semester })}
            onAddCourse={(semester) => setSchoolDialog({ semester })}
            onRemoveCourse={(code) => dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code })}
          />
        </Box>

        {foreignDialog && (
          <Suspense fallback={<DialogLoadingFallback title="国外课程" />}>
            <ForeignCourseDialog
              initialCourseId={foreignDialog.catalogId}
              initialCustomEntry={foreignDialog.customEntry}
              onClose={() => setForeignDialog(null)}
            />
          </Suspense>
        )}

        {schoolDialog && (
          <Suspense fallback={<DialogLoadingFallback title={schoolDialog.code ? '课程详情' : '校内课程'} />}>
            <SchoolCourseDialog
              initialCode={schoolDialog.code}
              initialSemester={schoolDialog.semester}
              onClose={() => setSchoolDialog(null)}
            />
          </Suspense>
        )}
      </CardContent>
    </Card>
  );
});
