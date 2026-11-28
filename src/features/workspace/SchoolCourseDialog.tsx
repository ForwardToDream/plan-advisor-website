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
import {
  BackArrowIcon,
  BlockSlashIcon,
  CloseXIcon,
  MinusIcon,
  PadlockIcon,
  PlusIcon,
} from '../../components/AppIcons';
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
  getFixedMajorSchoolCourse,
  getSchoolConflictCodes,
  isFixedMajorSchoolCourseCode,
  sanitizeUserCoreCodes,
} from '../../services/smartSolver';
import { CrownIcon } from '../../components/CrownIcon';
import { InfoTooltip } from '../../components/InfoTooltip';
import { useAdvisor } from '../../store/AdvisorContext';
import { SEMESTER_LABELS } from '../../types/advisor';
import type { ForeignEntry, SemesterCode } from '../../types/advisor';
import { ForeignCourseDetails } from './foreignDialog/ForeignCourseDetailView';
import { normalizeForeignCreditStep } from './foreignDialog/ForeignCreditSlider';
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

/** Unified modal browser and detail viewer for school courses (with core crown actions) and foreign courses. */
export function SchoolCourseDialog({
  initialCode,
  initialSemester,
  initialForeignId,
  initialCustomForeign,
  onClose,
}: {
  initialCode?: string;
  initialSemester?: SemesterCode;
  initialForeignId?: string;
  initialCustomForeign?: ForeignEntry;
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
  const [foreignDetailId, setForeignDetailId] = useState<string | undefined>(initialForeignId);
  const [foreignCustomEntry, setForeignCustomEntry] = useState<ForeignEntry | undefined>(initialCustomForeign);
  const openedDirectlyToDetail = Boolean(initialCode || initialForeignId || initialCustomForeign);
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
  const [draftForeignCredits, setDraftForeignCredits] = useState<Record<string, number>>({});

  const updateDraftForeignCredits = (catalogId: string, credits: number) => {
    setDraftForeignCredits((prev) => ({
      ...prev,
      [catalogId]: normalizeForeignCreditStep(credits),
    }));
  };

  useEffect(() => {
    setListError(false);
    if (view === 'plan' || view === 'foreign') return;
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
  const selected = useMemo(
    () => new Set(state.plan.schoolCourseCodes),
    [state.plan.schoolCourseCodes],
  );
  const userCoreSet = useMemo(
    () => new Set(sanitizeUserCoreCodes(state.plan.selectedCoreIds, state.plan.schoolCourseCodes)),
    [state.plan.selectedCoreIds, state.plan.schoolCourseCodes],
  );
  const schoolConflicts = useMemo(
    () => getSchoolConflictCodes(state.plan.schoolCourseCodes),
    [state.plan.schoolCourseCodes],
  );
  const selectedForeignByCatalogId = useMemo(
    () =>
      new Map(
        state.plan.foreignCourses
          .filter((f) => f.catalogId)
          .map((f) => [f.catalogId!, f]),
      ),
    [state.plan.foreignCourses],
  );

  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const compareCourses = useMemo(
    () => createCourseRankComparator(state.preferences),
    [state.preferences],
  );
  const isBrowsableCode = (code: string) =>
    !(selected.has(code) || isFixedMajorSchoolCourseCode(code));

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
  }, [compareCourses, normalizedQuery, planPool, selected, semester, view]);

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
  }, [catalog, compareCourses, normalizedQuery, selected, semester, view]);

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

  const activeForeignCatalog = foreignDetailId
    ? AdvisorRepository.getForeignCourseById(foreignDetailId)
    : undefined;
  const activeForeignCustom = !activeForeignCatalog && foreignCustomEntry
    ? state.plan.foreignCourses.find((f) => f.id === foreignCustomEntry.id)
    : undefined;
  const inForeignDetail = Boolean(activeForeignCatalog || activeForeignCustom);
  const inDetail = Boolean(detailCode || inForeignDetail);

  const handleSelectCourse = async (code: string, asCore = false) => {
    if (selected.has(code)) {
      dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code });
      return;
    }
    const poolItem = planPoolByCode.get(code);
    if (poolItem) {
      const targetSem = semester || poolItem.sem;
      dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code, semester: targetSem, asCore });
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
      dispatch({ type: 'TOGGLE_SCHOOL_COURSE', code, semester: targetSem, course: customCourse, asCore });
    } catch {
      dispatch({ type: 'SHOW_TOAST', message: '加载课程详情失败，请重试', severity: 'warning' });
    } finally {
      setAddingCode((current) => (current === code ? null : current));
    }
  };

  const renderAddButtons = (code: string) => {
    const knownCredits = planPoolByCode.get(code)?.credits
      ?? (course?.code === code ? course.credits : catalogByCode.get(code)?.credits);
    const missingCredits = !selected.has(code)
      && !planPoolByCode.has(code)
      && (knownCredits === null || knownCredits === undefined || knownCredits <= 0);
    const addLabel = semester ? `加入${SEMESTER_LABELS[semester]}` : '加入';
    const crownLabel = semester ? `加入${SEMESTER_LABELS[semester]}并设为核心课` : '加入并设为核心课';

    if (!selected.has(code) && schoolConflicts.has(code)) {
      return (
        <InfoTooltip title="已选同名互斥课程">
          <span>
            <IconButton size="small" disabled aria-label="已选同名互斥课程">
              <PadlockIcon fontSize="small" />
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
              <BlockSlashIcon fontSize="small" />
            </IconButton>
          </span>
        </InfoTooltip>
      );
    }

    return (
      <>
        <Tooltip title={crownLabel}>
          <span>
            <IconButton
              size="small"
              aria-label={crownLabel}
              disabled={addingCode === code}
              onClick={() => { void handleSelectCourse(code, true); }}
              sx={(theme) => ({
                border: 1,
                borderColor: 'success.main',
                bgcolor: theme.palette.mode === 'dark' ? 'rgba(52, 211, 153, 0.14)' : 'rgba(4, 120, 87, 0.10)',
                borderRadius: 2,
                '&:hover': {
                  bgcolor: theme.palette.mode === 'dark' ? 'rgba(52, 211, 153, 0.24)' : 'rgba(4, 120, 87, 0.18)',
                },
                '&.Mui-disabled': { bgcolor: 'action.disabledBackground', borderColor: 'divider' },
              })}
            >
              <CrownIcon filled size={16} />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={addLabel}>
          <span>
            <IconButton
              size="small"
              aria-label={addLabel}
              disabled={addingCode === code}
              onClick={() => { void handleSelectCourse(code, false); }}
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
                <PlusIcon fontSize="small" />
              )}
            </IconButton>
          </span>
        </Tooltip>
      </>
    );
  };

  const selectedForeignEntry = activeForeignCatalog
    ? selectedForeignByCatalogId.get(activeForeignCatalog.id)
    : undefined;
  const removableForeignId = selectedForeignEntry?.id ?? activeForeignCustom?.id;

  const renderDetailHeaderAction = () => {
    if (inForeignDetail) {
      if (removableForeignId || !activeForeignCatalog) return null;
      const catalogCredits = normalizeForeignCreditStep(
        draftForeignCredits[activeForeignCatalog.id] ?? activeForeignCatalog.credits,
      );
      return (
        <Tooltip title={semester ? `加入${SEMESTER_LABELS[semester]}` : '加入'}>
          <IconButton
            size="small"
            aria-label={`加入 ${activeForeignCatalog.name}`}
            onClick={() =>
              dispatch({
                type: 'ADD_FOREIGN',
                entry: {
                  catalogId: activeForeignCatalog.id,
                  name: activeForeignCatalog.name,
                  university: activeForeignCatalog.university,
                  credits: catalogCredits,
                  ...(semester ? { sem: semester } : {}),
                },
              })
            }
            sx={{
              bgcolor: 'secondary.main',
              color: 'secondary.contrastText',
              borderRadius: 2,
              '&:hover': { bgcolor: 'secondary.dark' },
            }}
          >
            <PlusIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      );
    }

    if (!detailCode) return null;
    const isFixed = isFixedMajorSchoolCourseCode(detailCode);
    if (isFixed || selected.has(detailCode)) {
      const isCore = userCoreSet.has(detailCode);
      const crownToggleLabel = isCore ? '取消核心课' : '指定为核心课';
      return (
        <Stack direction="row" alignItems="center" spacing={0.6}>
          <Tooltip title={crownToggleLabel}>
            <IconButton
              size="small"
              aria-label={crownToggleLabel}
              aria-pressed={isCore}
              onClick={() => dispatch({ type: 'TOGGLE_CORE', coreId: detailCode })}
              sx={(theme) => ({
                border: 1,
                borderColor: isCore ? 'success.main' : 'divider',
                bgcolor: isCore
                  ? (theme.palette.mode === 'dark' ? 'rgba(52, 211, 153, 0.14)' : 'rgba(4, 120, 87, 0.10)')
                  : 'transparent',
                borderRadius: 2,
                '&:hover': {
                  bgcolor: isCore
                    ? (theme.palette.mode === 'dark' ? 'rgba(52, 211, 153, 0.24)' : 'rgba(4, 120, 87, 0.18)')
                    : 'action.hover',
                },
              })}
            >
              <CrownIcon filled={isCore} size={17} />
            </IconButton>
          </Tooltip>
          {isFixed && (
            <Chip size="small" label="已完成" color="primary" variant="outlined" sx={{ height: 22, fontSize: 11 }} />
          )}
        </Stack>
      );
    }

    return renderAddButtons(detailCode);
  };

  const foreignRemoveAction = removableForeignId ? (
    <Tooltip title="移出方案">
      <IconButton
        size="small"
        color="error"
        aria-label="移出国外课"
        onClick={() => {
          dispatch({ type: 'REMOVE_FOREIGN', id: removableForeignId });
          if (!activeForeignCatalog) setForeignCustomEntry(undefined);
        }}
        sx={{ border: 1, borderColor: 'error.main', borderRadius: 2 }}
      >
        <MinusIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  ) : undefined;

  const detailRemoveAction = detailCode && selected.has(detailCode) && !isFixedMajorSchoolCourseCode(detailCode) ? (
    <Tooltip title="移出方案">
      <IconButton
        size="small"
        color="error"
        aria-label="移出方案"
        onClick={() => { void handleSelectCourse(detailCode); }}
        sx={{ border: 1, borderColor: 'error.main', borderRadius: 2 }}
      >
        <MinusIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  ) : undefined;

  const retryButton = <Button size="small" onClick={() => setRetry((current) => current + 1)}>重试</Button>;
  const catalogMatch = detailCode ? catalogByCode.get(detailCode) : undefined;
  const activeFixedCourse = detailCode ? getFixedMajorSchoolCourse(detailCode) : undefined;
  const localDetailCourse = detailCode
    ? (planPoolByCode.get(detailCode) ?? state.plan.customSchoolCourses?.[detailCode])
    : undefined;
  const title = inForeignDetail
    ? (activeForeignCatalog?.name ?? activeForeignCustom?.name ?? '国外课程')
    : detailCode
    ? (course?.code === detailCode
        ? course.name
        : activeFixedCourse?.name ?? localDetailCourse?.name ?? catalogMatch?.name ?? '课程详情')
    : '选择课程';

  return (
    <Dialog open onClose={onClose} fullScreen={isCompact} fullWidth maxWidth="md" scroll="paper">
      <DialogTitle
        component="div"
        sx={{ py: 1.35, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
      >
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0, flex: 1 }}>
          {inDetail && !openedDirectlyToDetail && (
            <Tooltip title="返回">
              <IconButton
                size="small"
                aria-label="返回列表"
                onClick={() => {
                  setDetailCode(undefined);
                  setForeignDetailId(undefined);
                  setForeignCustomEntry(undefined);
                }}
              >
                <BackArrowIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Typography variant="h6" noWrap title={title} sx={{ minWidth: 0 }}>
            {title}
          </Typography>
          {inDetail && <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 0.6 }}>{renderDetailHeaderAction()}</Box>}
        </Stack>
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ flexShrink: 0 }}>
          <Tooltip title="关闭">
            <IconButton size="small" aria-label="关闭" onClick={onClose}>
              <CloseXIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </DialogTitle>
      <DialogContent dividers sx={{ overflowX: 'hidden' }}>
        {inForeignDetail ? (() => {
          const activeEntry = selectedForeignEntry ?? activeForeignCustom;
          const activeForeignCredits = activeEntry
            ? activeEntry.credits
            : activeForeignCatalog
            ? (draftForeignCredits[activeForeignCatalog.id] ?? activeForeignCatalog.credits)
            : undefined;
          return (
            <ForeignCourseDetails
              course={activeForeignCatalog}
              customEntry={activeForeignCustom}
              planCredits={activeForeignCredits}
              planSem={activeEntry ? (activeEntry.sem ?? activeForeignCatalog?.recommendedSem ?? '3-1') : undefined}
              onChangeCredits={
                activeEntry
                  ? (credits) => dispatch({ type: 'UPDATE_FOREIGN', id: activeEntry.id, patch: { credits } })
                  : activeForeignCatalog
                  ? (credits) => updateDraftForeignCredits(activeForeignCatalog.id, credits)
                  : undefined
              }
              onChangeSem={
                activeEntry
                  ? (sem) => dispatch({ type: 'UPDATE_FOREIGN', id: activeEntry.id, patch: { sem } })
                  : undefined
              }
              removeAction={foreignRemoveAction}
            />
          );
        })() : detailCode ? (
          <SchoolCourseDetailContent
            detailCode={detailCode}
            course={course}
            detailError={detailError}
            retryButton={retryButton}
            activeFixedCourse={activeFixedCourse}
            localDetailCourse={localDetailCourse}
            themeMode={state.themeMode}
            removeAction={detailRemoveAction}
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
            onSelectForeignDetail={setForeignDetailId}
            draftForeignCredits={draftForeignCredits}
            onChangeDraftForeignCredits={updateDraftForeignCredits}
            onClose={onClose}
            renderAction={renderAddButtons}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
