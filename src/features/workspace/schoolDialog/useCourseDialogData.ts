import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { AdvisorRepository } from '../../../services/advisorRepository';
import {
  getCachedCatalogCourse,
  getCachedCourseCatalogIndex,
  readCatalogCourse,
  readCourseCatalogIndex,
  readUnlinkedCourseSources,
} from '../../../services/courseCatalog';
import type { CourseCatalogRecord, CourseSource } from '../../../services/courseCatalog';
import {
  getSchoolConflictCodes,
  isFixedMajorSchoolCourseCode,
  sanitizeUserCoreCodes,
} from '../../../services/smartSolver';
import { SEMESTER_LABELS } from '../../../types/advisor';
import type { AdvisorPlanState, SemesterCode, UserPreferences } from '../../../types/advisor';
import {
  createCourseRankComparator,
  expandCatalogSemesters,
  matchesSearchTerms,
} from './schoolCatalogHelpers';
import type { SchoolDialogView } from './schoolCatalogHelpers';

interface UseCourseDialogDataParams {
  plan: AdvisorPlanState;
  preferences: UserPreferences;
  view: SchoolDialogView;
  query: string;
  semester: SemesterCode | '';
  detailCode?: string;
  retry: number;
}

/** Encapsulates catalog/unlinked/detail async loading, search filtering, and selection lookups for SchoolCourseDialog. */
export function useCourseDialogData({
  plan,
  preferences,
  view,
  query,
  semester,
  detailCode,
  retry,
}: UseCourseDialogDataParams) {
  const deferredQuery = useDeferredValue(query);
  const [course, setCourse] = useState<CourseCatalogRecord | undefined>(() =>
    detailCode ? getCachedCatalogCourse(detailCode) : undefined,
  );
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof readCourseCatalogIndex>> | undefined>(
    () => getCachedCourseCatalogIndex(),
  );
  const [unlinked, setUnlinked] = useState<CourseSource[]>();
  const [listError, setListError] = useState(false);
  const [detailError, setDetailError] = useState(false);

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
      readCourseCatalogIndex()
        .then((index) => { if (active) setCatalog(index); })
        .catch(() => { if (active) setListError(true); });
    } else {
      readUnlinkedCourseSources()
        .then((sources) => { if (active) setUnlinked(sources); })
        .catch(() => { if (active) setListError(true); });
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
    readCatalogCourse(detailCode)
      .then((record) => { if (active) setCourse(record); })
      .catch(() => { if (active) setDetailError(true); });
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
    () => new Set(plan.schoolCourseCodes),
    [plan.schoolCourseCodes],
  );
  const userCoreSet = useMemo(
    () => new Set(sanitizeUserCoreCodes(plan.selectedCoreIds, plan.schoolCourseCodes)),
    [plan.selectedCoreIds, plan.schoolCourseCodes],
  );
  const schoolConflicts = useMemo(
    () => getSchoolConflictCodes(plan.schoolCourseCodes),
    [plan.schoolCourseCodes],
  );
  const selectedForeignByCatalogId = useMemo(
    () =>
      new Map(
        plan.foreignCourses
          .filter((f) => f.catalogId)
          .map((f) => [f.catalogId!, f]),
      ),
    [plan.foreignCourses],
  );

  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const compareCourses = useMemo(
    () => createCourseRankComparator(preferences),
    [preferences],
  );

  const planResults = useMemo(() => {
    if (view !== 'plan') return [];
    return planPool
      .filter(
        (item) =>
          !(selected.has(item.code) || isFixedMajorSchoolCourseCode(item.code)) &&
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
          !(selected.has(item.code) || isFixedMajorSchoolCourseCode(item.code)) &&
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

  const listReady = view === 'plan' || (view === 'catalog' ? Boolean(catalog) : Boolean(unlinked));

  return {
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
  };
}
