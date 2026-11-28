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
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';

import { useAdvisor } from '../../store/AdvisorContext';
import { AdvisorRepository } from '../../services/advisorRepository';
import {
  loadForeignCourseDialog,
  loadSchoolCourseDialog,
  preloadForeignCourseDialog,
  preloadSchoolCatalog,
  preloadSchoolDetail,
} from '../../services/prefetchManager';
import { getFutureImTagStyles } from '../../theme/advisorTheme';
import { CARD_CONTENT_SX, useCompactViewport } from '../../theme/layout';
import { SELECTABLE_SEMESTERS, SEMESTER_LABELS } from '../../types/advisor';
import type { ForeignEntry, SemesterCode, SolvedCourse } from '../../types/advisor';
import { CommitSlider } from '../../components/CommitSlider';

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

const ForeignCourseCardItem: React.FC<{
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

        {/* Upper Section: Foreign New Courses */}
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

        {/* Lower Section: Existing School Courses */}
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

          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden', width: '100%', minWidth: 0 }}>
            <Table
              size="small"
              aria-label="按学期排列的校内课程"
              sx={{
                width: '100%',
                tableLayout: 'fixed',
                '& .MuiTableCell-root': { borderColor: 'divider' },
                '& tr:last-of-type > *': { borderBottom: 0 },
              }}
            >
              <TableBody>
                {schoolSemesterGroups.map(({ semester, label, courses }) => {
                  const isCompletedRow = semester === '1-1~2-1';
                  return (
                  <TableRow key={semester}>
                    <TableCell
                      component="th"
                      scope="row"
                      sx={{
                        width: { xs: 76, sm: 100 },
                        px: 1.3,
                        py: 1.25,
                        verticalAlign: 'top',
                        bgcolor: 'action.hover',
                        borderRight: 1,
                        color: 'primary.main',
                        fontWeight: 700,
                      }}
                    >
                      {label}
                    </TableCell>
                    <TableCell sx={{ px: 1.15, py: 1, minWidth: 0, overflow: 'hidden' }}>
                      <Stack direction="row" flexWrap="wrap" gap={0.75}>
                        {courses.map((course) => {
                          const isFixed = Boolean(course.fixedCompleted);
                          const college = AdvisorRepository.getSchoolCourseCollege(
                            course.code,
                            state.plan.customSchoolCourses?.[course.code]?.colleges,
                          );
                          const imTagStyle = getFutureImTagStyles(
                            AdvisorRepository.getFutureImCurriculumTag(course.code),
                            state.themeMode,
                          );
                          return (
                            <Chip
                              key={course.code}
                              size="small"
                              variant="outlined"
                              title={imTagStyle ? `${course.name}（${imTagStyle.fullLabel}）` : undefined}
                              label={
                                <>
                                  {course.name} ·{' '}
                                  <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                                    {course.credits} cr{' '}
                                    <Box
                                      component="abbr"
                                      title={college?.name ?? '授课学院待确认'}
                                      sx={{
                                        color: imTagStyle ? imTagStyle.textColor : 'text.secondary',
                                        opacity: imTagStyle ? 0.85 : 1,
                                        textDecoration: 'none',
                                      }}
                                    >
                                      {college?.abbreviation ?? '待'}
                                    </Box>
                                  </Box>
                                </>
                              }
                              onClick={() => setSchoolDialog({ code: course.code, semester })}
                              onPointerEnter={() => preloadSchoolDetail(course.code)}
                              onFocus={() => preloadSchoolDetail(course.code)}
                              onTouchStart={() => preloadSchoolDetail(course.code)}
                              onDelete={
                                isFixed
                                  ? undefined
                                  : () => dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code: course.code })
                              }
                              sx={{
                                height: 'auto',
                                minHeight: 24,
                                maxWidth: '100%',
                                py: 0.2,
                                ...(imTagStyle && {
                                  bgcolor: imTagStyle.bgcolor,
                                  borderColor: imTagStyle.borderColor,
                                  borderWidth: 1.5,
                                  color: imTagStyle.textColor,
                                  '&:hover': { bgcolor: imTagStyle.hoverBg },
                                  '& .MuiChip-deleteIcon': {
                                    color: imTagStyle.borderColor,
                                    '&:hover': { color: imTagStyle.textColor },
                                  },
                                }),
                                '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
                                '& .MuiChip-deleteIcon': { flexShrink: 0 },
                              }}
                            />
                          );
                        })}
                        {!isCompletedRow && (
                          <Tooltip title={`${label}添加课程`}>
                            <IconButton
                              size="small"
                              color="primary"
                              aria-label={`${label}添加校内课`}
                              onClick={() => setSchoolDialog({ semester })}
                              onPointerEnter={preloadSchoolCatalog}
                              onFocus={preloadSchoolCatalog}
                              onTouchStart={preloadSchoolCatalog}
                              sx={{
                                width: 28,
                                height: 24,
                                borderRadius: 1.5,
                                border: 1,
                                borderStyle: 'dashed',
                                borderColor: 'primary.main',
                              }}
                            >
                              <AddRoundedIcon sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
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
