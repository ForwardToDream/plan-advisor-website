import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import BlockRoundedIcon from '@mui/icons-material/BlockRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import { AdvisorRepository } from '../../services/advisorRepository';
import { useCompactViewport } from '../../theme/layout';
import {
  getCachedCatalogCourse,
  getCachedCourseCatalogIndex,
  readCatalogCourse,
  readCourseCatalogIndex,
  readUnlinkedCourseSources,
} from '../../services/courseCatalog';
import type { CourseCatalogRecord, CourseSource } from '../../services/courseCatalog';
import {
  getAllCoreManagedCodes,
  getAuthoritativeCoreGroups,
  getFixedMajorSchoolCodes,
  getFixedMajorSchoolCourse,
  getSchoolConflictCodes,
  isCoreManagedCourseCode,
  isFixedMajorSchoolCourseCode,
} from '../../services/smartSolver';
import { InfoTooltip } from '../../components/InfoTooltip';
import { useAdvisor } from '../../store/AdvisorContext';
import { SEMESTER_LABELS } from '../../types/advisor';
import type { ImCoreCourse, SemesterCode } from '../../types/advisor';
import { SchoolCourseDetailContent } from './schoolDialog/SchoolCourseDetailView';
import { SchoolCourseListView } from './schoolDialog/SchoolCourseListView';
import {
  buildCustomSchoolCourse,
  createCourseRankComparator,
  expandCatalogSemesters,
  matchesSearchTerms,
  resolveCatalogTargetSemester,
} from './schoolDialog/schoolCatalogHelpers';
import type { SchoolDialogView } from './schoolDialog/schoolCatalogHelpers';

/** Modal browser and detail viewer for school courses, core equivalents, and unlinked records. */
export function SchoolCourseDialog({
  initialCode,
  initialSemester,
  coreCourse,
  onClose,
}: {
  initialCode?: string;
  initialSemester?: SemesterCode;
  coreCourse?: ImCoreCourse;
  onClose: () => void;
}) {
  const { state, dispatch } = useAdvisor();
  const isCompact = useCompactViewport();
  const [view, setView] = useState<SchoolDialogView>('plan');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [semester, setSemester] = useState<SemesterCode | ''>(initialSemester ?? '');
  const [page, setPage] = useState(0);
  const [detailCode, setDetailCode] = useState(initialCode);
  const openedDirectlyToDetail = Boolean(initialCode);
  const [course, setCourse] = useState<CourseCatalogRecord | undefined>(() =>
    initialCode ? getCachedCatalogCourse(initialCode) : undefined,
  );
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof readCourseCatalogIndex>> | undefined>(
    () => getCachedCourseCatalogIndex(),
  );
  const [unlinked, setUnlinked] = useState<CourseSource[]>();
  const [listError, setListError] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [addingCode, setAddingCode] = useState<string | null>(null);

  useEffect(() => {
    setListError(false);
    if (view === 'plan') return;
    let active = true;
    if (view === 'catalog') {
      const cached = getCachedCourseCatalogIndex();
      if (cached) {
        setCatalog(cached);
        return;
      }
      readCourseCatalogIndex().then((index) => {
        if (active) setCatalog(index);
      }).catch(() => { if (active) setListError(true); });
    } else {
      readUnlinkedCourseSources().then((sources) => {
        if (active) setUnlinked(sources);
      }).catch(() => { if (active) setListError(true); });
    }
    return () => { active = false; };
  }, [view, retry]);

  useEffect(() => {
    if (!detailCode) return;
    const cached = getCachedCatalogCourse(detailCode);
    if (cached) {
      setCourse(cached);
      setDetailError(false);
      return;
    }
    let active = true;
    setDetailError(false);
    readCatalogCourse(detailCode).then((record) => {
      if (active) setCourse(record);
    }).catch(() => { if (active) setDetailError(true); });
    return () => { active = false; };
  }, [detailCode, retry]);

  const planPool = AdvisorRepository.getCuratedSchoolPool();
  const planPoolByCode = useMemo(
    () => new Map(planPool.map((item) => [item.code, item])),
    [planPool],
  );
  const catalogByCode = useMemo(
    () => new Map((catalog?.courses ?? []).map((item) => [item.code, item])),
    [catalog],
  );
  const coreManagedCodes = useMemo(() => getAllCoreManagedCodes(), []);
  const fixedSchoolCodes = useMemo(() => getFixedMajorSchoolCodes(), []);
  const coreGroups = useMemo(() => getAuthoritativeCoreGroups(), []);
  const selected = useMemo(
    () => new Set(state.plan.schoolCourseCodes),
    [state.plan.schoolCourseCodes],
  );
  const schoolConflicts = useMemo(
    () => getSchoolConflictCodes(state.plan.schoolCourseCodes),
    [state.plan.schoolCourseCodes],
  );

  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const compareCourses = useMemo(
    () => createCourseRankComparator(state.preferences),
    [state.preferences],
  );
  const isBrowsableCode = (code: string) =>
    !(selected.has(code) || coreManagedCodes.has(code) || fixedSchoolCodes.has(code));

  const planResults = useMemo(() => {
    if (view !== 'plan') return [];
    return planPool
      .filter(
        (item) =>
          isBrowsableCode(item.code) &&
          (!semester || (item.sems ?? [item.sem]).includes(semester)) &&
          matchesSearchTerms([item.code, item.name, ...item.colleges], normalizedQuery),
      )
      .map((item) => ({
        code: item.code,
        name: item.name,
        summary: [
          item.code,
          `${item.credits} 学分`,
          (item.sems ?? [item.sem]).map((s) => SEMESTER_LABELS[s]).join('/'),
          AdvisorRepository.getSchoolCourseCollege(item.code)?.abbreviation,
        ].filter(Boolean).join(' · '),
      }))
      .sort(compareCourses);
  }, [compareCourses, coreManagedCodes, fixedSchoolCodes, normalizedQuery, planPool, selected, semester, view]);

  const catalogResults = useMemo(() => {
    if (view !== 'catalog' || !catalog) return [];
    return catalog.courses
      .filter(
        (item) =>
          isBrowsableCode(item.code) &&
          (!semester || expandCatalogSemesters(item.semesters).includes(semester)) &&
          matchesSearchTerms(
            [item.code, item.name, ...item.aliases, ...item.offeringColleges, ...item.curriculumColleges],
            normalizedQuery,
          ),
      )
      .map((item) => ({
        code: item.code,
        name: item.name,
        summary: [
          item.code,
          item.credits !== null ? `${item.credits} 学分` : '缺学分',
          item.semesters.length > 0 ? item.semesters.join('/') : '学期未标明',
          item.offeringColleges[0] ?? (item.curriculumColleges.length === 1 ? item.curriculumColleges[0] : undefined),
        ].filter(Boolean).join(' · '),
      }))
      .sort(compareCourses);
  }, [catalog, compareCourses, coreManagedCodes, fixedSchoolCodes, normalizedQuery, selected, semester, view]);

  const unlinkedResults = useMemo(() => {
    if (view !== 'unlinked' || !unlinked) return [];
    return unlinked.filter((source) =>
      matchesSearchTerms(
        [
          source.file,
          String(source.fields.course_name ?? ''),
          String(source.fields.course_code ?? ''),
          String(source.fields.major ?? source.fields.program ?? source.fields.course_category ?? ''),
        ],
        normalizedQuery,
      ),
    );
  }, [normalizedQuery, unlinked, view]);

  const handleSelectCourse = async (code: string) => {
    if (selected.has(code)) {
      dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code });
      return;
    }
    const poolItem = planPoolByCode.get(code);
    if (poolItem) {
      const targetSem = semester || poolItem.sem;
      dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code, semester: targetSem });
      return;
    }
    setAddingCode(code);
    try {
      const record = course?.code === code ? course : await readCatalogCourse(code);
      if (record.credits === null || record.credits <= 0) {
        dispatch({ type: 'SHOW_TOAST', message: '该课程原始资料缺少学分，无法直接加入配平', severity: 'warning' });
        return;
      }
      const targetSem = resolveCatalogTargetSemester(record.semesters, semester, initialSemester);
      const customCourse = buildCustomSchoolCourse(record, targetSem);
      dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code, semester: targetSem, course: customCourse });
    } catch {
      dispatch({ type: 'SHOW_TOAST', message: '加载课程详情失败，请重试', severity: 'warning' });
    } finally {
      setAddingCode((current) => (current === code ? null : current));
    }
  };

  const renderSelectionAction = (code: string) => {
    const knownCredits = planPoolByCode.get(code)?.credits
      ?? (course?.code === code ? course.credits : catalogByCode.get(code)?.credits);
    const missingCredits = !selected.has(code)
      && !planPoolByCode.has(code)
      && (knownCredits === null || knownCredits === undefined || knownCredits <= 0);
    const addLabel = semester ? `加入${SEMESTER_LABELS[semester]}` : '加入';

    if (isFixedMajorSchoolCourseCode(code)) {
      return <Chip size="small" label="已完成" color="primary" variant="outlined" sx={{ height: 22, fontSize: 11 }} />;
    }
    if (coreCourse || isCoreManagedCourseCode(code)) {
      return <Chip size="small" label="核心课" color="primary" variant="outlined" sx={{ height: 22, fontSize: 11 }} />;
    }
    if (!selected.has(code) && schoolConflicts.has(code)) {
      return (
        <InfoTooltip title="已选同名互斥课程">
          <span>
            <IconButton size="small" disabled aria-label="已选同名互斥课程">
              <LockOutlinedIcon fontSize="small" />
            </IconButton>
          </span>
        </InfoTooltip>
      );
    }
    if (missingCredits) {
      return (
        <InfoTooltip title="缺学分">
          <span>
            <IconButton size="small" disabled aria-label="缺学分">
              <BlockRoundedIcon fontSize="small" />
            </IconButton>
          </span>
        </InfoTooltip>
      );
    }
    if (selected.has(code)) {
      return (
        <Tooltip title="移出">
          <IconButton
            size="small"
            color="error"
            aria-label="移出方案"
            onClick={() => { void handleSelectCourse(code); }}
            sx={{ border: 1, borderColor: 'error.main', borderRadius: 2 }}
          >
            <RemoveRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      );
    }
    return (
      <Tooltip title={addLabel}>
        <span>
          <IconButton
            size="small"
            aria-label={addLabel}
            disabled={addingCode === code}
            onClick={() => { void handleSelectCourse(code); }}
            sx={{
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              borderRadius: 2,
              '&:hover': { bgcolor: 'primary.dark' },
              '&.Mui-disabled': { bgcolor: 'action.disabledBackground' },
            }}
          >
            {addingCode === code ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <AddRoundedIcon fontSize="small" />
            )}
          </IconButton>
        </span>
      </Tooltip>
    );
  };

  const retryButton = <Button size="small" onClick={() => setRetry((current) => current + 1)}>重试</Button>;
  const catalogMatch = detailCode ? catalogByCode.get(detailCode) : undefined;
  const activeFixedCourse = detailCode ? getFixedMajorSchoolCourse(detailCode) : undefined;
  const activeCoreGroup = detailCode
    ? coreGroups.find(
        (group) =>
          group.code === detailCode ||
          group.members.some((m) => m.id === coreCourse?.id || m.regularCode === detailCode),
      )
    : undefined;
  const localDetailCourse = detailCode
    ? (planPoolByCode.get(detailCode) ?? state.plan.customSchoolCourses?.[detailCode])
    : undefined;
  const title = detailCode
    ? (course?.code === detailCode
        ? course.name
        : activeCoreGroup?.name ?? activeFixedCourse?.name ?? localDetailCourse?.name ?? catalogMatch?.name ?? '课程详情')
    : '校内课程';

  return (
    <Dialog open onClose={onClose} fullScreen={isCompact} fullWidth maxWidth="md" scroll="paper">
      <DialogTitle
        component="div"
        sx={{ py: 1.35, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
      >
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0, flex: 1 }}>
          {detailCode && !openedDirectlyToDetail && (
            <Tooltip title="返回">
              <IconButton size="small" aria-label="返回列表" onClick={() => setDetailCode(undefined)}>
                <ArrowBackRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Typography variant="h6" noWrap title={title} sx={{ minWidth: 0 }}>
            {title}
          </Typography>
          {detailCode && <Box sx={{ flexShrink: 0 }}>{renderSelectionAction(detailCode)}</Box>}
        </Stack>
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ flexShrink: 0 }}>
          <Tooltip title="关闭">
            <IconButton size="small" aria-label="关闭" onClick={onClose}>
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        {detailCode ? (
          <SchoolCourseDetailContent
            detailCode={detailCode}
            course={course}
            detailError={detailError}
            retryButton={retryButton}
            activeCoreGroup={activeCoreGroup}
            activeFixedCourse={activeFixedCourse}
            localDetailCourse={localDetailCourse}
            themeMode={state.themeMode}
          />
        ) : (
          <SchoolCourseListView
            view={view}
            query={query}
            semester={semester}
            page={page}
            listError={listError}
            listReady={view === 'plan' || (view === 'catalog' ? Boolean(catalog) : Boolean(unlinked))}
            results={view === 'plan' ? planResults : catalogResults}
            unlinkedResults={unlinkedResults}
            themeMode={state.themeMode}
            retryButton={retryButton}
            onViewChange={(nextView) => { setView(nextView); setPage(0); }}
            onQueryChange={(nextQuery) => { setQuery(nextQuery); setPage(0); }}
            onSemesterChange={(nextSem) => { setSemester(nextSem); setPage(0); }}
            onPageChange={setPage}
            onSelectDetail={setDetailCode}
            renderAction={renderSelectionAction}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
