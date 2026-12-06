import { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { BackArrowIcon, CloseXIcon } from '../../components/AppIcons';
import { AdvisorRepository } from '../../services/advisorRepository';
import { useCompactViewport } from '../../theme/layout';
import { readCatalogCourse } from '../../services/courseCatalog';
import { getFixedMajorSchoolCourse, isFixedMajorSchoolCourseCode } from '../../services/smartSolver';
import { useAdvisor } from '../../store/AdvisorContext';
import type { ForeignEntry, SemesterCode } from '../../types/advisor';
import { ForeignCourseDetails } from './foreignDialog/ForeignCourseDetailView';
import { normalizeForeignCreditStep } from './foreignDialog/ForeignCreditSlider';
import {
  ForeignAddHeaderButton,
  RemoveCourseActionButton,
  SchoolCoreToggleActions,
  SchoolCourseAddButtons,
} from './schoolDialog/SchoolCourseActions';
import { SchoolCourseDetailContent } from './schoolDialog/SchoolCourseDetailView';
import { SchoolCourseListView } from './schoolDialog/SchoolCourseListView';
import { buildCustomSchoolCourse, resolveCatalogTargetSemester } from './schoolDialog/schoolCatalogHelpers';
import type { SchoolDialogView } from './schoolDialog/schoolCatalogHelpers';
import { useCourseDialogData } from './schoolDialog/useCourseDialogData';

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
  const [semester, setSemester] = useState<SemesterCode | ''>(initialSemester ?? '');
  const [page, setPage] = useState(0);
  const [detailCode, setDetailCode] = useState(initialCode);
  const [foreignDetailId, setForeignDetailId] = useState<string | undefined>(initialForeignId);
  const [foreignCustomEntry, setForeignCustomEntry] = useState<ForeignEntry | undefined>(initialCustomForeign);
  const openedDirectlyToDetail = Boolean(initialCode || initialForeignId || initialCustomForeign);
  const [retry, setRetry] = useState(0);
  const [addingCode, setAddingCode] = useState<string | null>(null);
  const [draftForeignCredits, setDraftForeignCredits] = useState<Record<string, number>>({});

  const {
    course,
    listError,
    detailError,
    listReady,
    planPoolByCode,
    catalogByCode,
    selected,
    userCoreSet,
    schoolConflicts,
    selectedForeignByCatalogId,
    planResults,
    catalogResults,
    unlinkedResults,
  } = useCourseDialogData({
    plan: state.plan,
    preferences: state.preferences,
    view,
    query,
    semester,
    detailCode,
    retry,
  });

  const updateDraftForeignCredits = (catalogId: string, credits: number) => {
    setDraftForeignCredits((prev) => ({
      ...prev,
      [catalogId]: normalizeForeignCreditStep(credits),
    }));
  };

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
    return (
      <SchoolCourseAddButtons
        code={code}
        semester={semester}
        isSelected={selected.has(code)}
        hasConflict={schoolConflicts.has(code)}
        missingCredits={missingCredits}
        isAdding={addingCode === code}
        onSelect={(targetCode, asCore) => { void handleSelectCourse(targetCode, asCore); }}
      />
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
        <ForeignAddHeaderButton
          courseName={activeForeignCatalog.name}
          semester={semester}
          onAdd={() =>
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
        />
      );
    }

    if (!detailCode) return null;
    const isFixed = isFixedMajorSchoolCourseCode(detailCode);
    if (isFixed || selected.has(detailCode)) {
      return (
        <SchoolCoreToggleActions
          isCore={userCoreSet.has(detailCode)}
          isFixed={isFixed}
          onToggleCore={() => dispatch({ type: 'TOGGLE_CORE', coreId: detailCode })}
        />
      );
    }
    return renderAddButtons(detailCode);
  };

  const foreignRemoveAction = removableForeignId ? (
    <RemoveCourseActionButton
      ariaLabel="移出国外课"
      onRemove={() => {
        dispatch({ type: 'REMOVE_FOREIGN', id: removableForeignId });
        if (!activeForeignCatalog) {
          setForeignCustomEntry(undefined);
          if (openedDirectlyToDetail) onClose();
        }
      }}
    />
  ) : undefined;

  const detailRemoveAction = detailCode && selected.has(detailCode) && !isFixedMajorSchoolCourseCode(detailCode) ? (
    <RemoveCourseActionButton
      ariaLabel="移出方案"
      onRemove={() => { void handleSelectCourse(detailCode); }}
    />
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

  const activeForeignEntry = selectedForeignEntry ?? activeForeignCustom;
  const activeForeignCredits = activeForeignEntry
    ? activeForeignEntry.credits
    : activeForeignCatalog
    ? (draftForeignCredits[activeForeignCatalog.id] ?? activeForeignCatalog.credits)
    : undefined;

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
          {inDetail && (
            <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 0.6 }}>
              {renderDetailHeaderAction()}
            </Box>
          )}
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
        {inForeignDetail ? (
          <ForeignCourseDetails
            course={activeForeignCatalog}
            customEntry={activeForeignCustom}
            planCredits={activeForeignCredits}
            planSem={activeForeignEntry ? (activeForeignEntry.sem ?? activeForeignCatalog?.recommendedSem ?? '3-1') : undefined}
            onChangeCredits={
              activeForeignEntry
                ? (credits) => dispatch({ type: 'UPDATE_FOREIGN', id: activeForeignEntry.id, patch: { credits } })
                : activeForeignCatalog
                ? (credits) => updateDraftForeignCredits(activeForeignCatalog.id, credits)
                : undefined
            }
            onChangeSem={
              activeForeignEntry
                ? (sem) => dispatch({ type: 'UPDATE_FOREIGN', id: activeForeignEntry.id, patch: { sem } })
                : undefined
            }
            removeAction={foreignRemoveAction}
          />
        ) : detailCode ? (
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
            listReady={listReady}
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
