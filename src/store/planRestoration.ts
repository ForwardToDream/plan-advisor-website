import {
  AdvisorPlanState,
  CuratedSchoolCourse,
  SemesterCode,
} from '../types/advisor';
import { AdvisorRepository, restoreCatalogSchoolCourse } from '../services/advisorRepository';
import {
  defaultProjectTitle,
  getSelectedCoreCodes,
  normalizeSelectedCoreIds,
  stripExcludedSchoolDuplicates,
} from '../services/smartSolver';

export const LEGACY_PRESET_IDS = new Set([
  'research_max',
  'balanced_recommended',
  'solid_mfg',
  'manipulation_vla',
  'locomotion_mpc',
  'vision_sim2real',
]);

const LEGACY_PRESET_PROJECT_TITLES = new Set([
  '机械臂抓取与语言条件操作策略',
  '足式机器人步态与抗扰运动控制',
  '具身视觉定位与三维场景重建',
]);

let foreignNameMapCache: Map<string, string> | null = null;
export function getForeignNameMap(): Map<string, string> {
  if (!foreignNameMapCache) {
    foreignNameMapCache = new Map(AdvisorRepository.getForeignTrackPool().map(({ id, name }) => [id, name]));
  }
  return foreignNameMapCache;
}

export function filterRecordByKey<T>(
  record: Record<string, T> | undefined,
  keep: (key: string) => boolean,
): Record<string, T> | undefined {
  if (!record || typeof record !== 'object') return undefined;
  const filtered = Object.fromEntries(Object.entries(record).filter(([key]) => keep(key)));
  return Object.keys(filtered).length > 0 ? filtered : undefined;
}

export function hasCompleteSavedPlan(saved: Partial<AdvisorPlanState> | undefined): boolean {
  return Boolean(
    saved &&
      typeof saved === 'object' &&
      Array.isArray(saved.selectedCoreIds) &&
      Array.isArray(saved.projects) &&
      saved.projects.length > 0 &&
      Array.isArray(saved.foreignCourses) &&
      Array.isArray(saved.schoolCourseCodes) &&
      (saved.thesisCredits === 10 || saved.thesisCredits === 13),
  );
}

function normalizeRestoredProjects(projects: AdvisorPlanState['projects']) {
  return projects.map((project, index) => ({
    id: project.id,
    title:
      project.id === 'proj-1' && 'stages' in project && LEGACY_PRESET_PROJECT_TITLES.has(project.title)
        ? defaultProjectTitle(index + 1)
        : project.title,
    credits: project.credits,
  }));
}

function normalizeRestoredForeign(
  foreignCourses: AdvisorPlanState['foreignCourses'],
  foreignNamesById: Map<string, string>,
) {
  return foreignCourses.map((course) => {
    const name = course.catalogId ? foreignNamesById.get(course.catalogId) : undefined;
    return name ? { ...course, name } : course;
  });
}

function normalizeCustomSchoolCourses(customSchoolCourses: AdvisorPlanState['customSchoolCourses']) {
  if (!customSchoolCourses || typeof customSchoolCourses !== 'object') return undefined;
  return Object.fromEntries(
    Object.entries(customSchoolCourses).map(([code, course]) => [
      code,
      restoreCatalogSchoolCourse(code, course),
    ]),
  );
}

function sanitizeSchoolFields(
  selectedCoreCodes: Set<string>,
  codes: string[],
  semesters?: Record<string, SemesterCode>,
  customs?: Record<string, CuratedSchoolCourse>,
) {
  const cleanCodes = stripExcludedSchoolDuplicates(
    codes.filter((code) => !selectedCoreCodes.has(code)),
  );
  const keepSet = new Set(cleanCodes);
  return {
    schoolCourseCodes: cleanCodes,
    schoolCourseSemesters: filterRecordByKey(semesters, (code) => keepSet.has(code)),
    customSchoolCourses: normalizeCustomSchoolCourses(
      filterRecordByKey(customs, (code) => keepSet.has(code)),
    ),
  };
}

export function restoreSavedPlan(
  saved: Partial<AdvisorPlanState> | undefined,
  fallbackPlanOrGetter: AdvisorPlanState | (() => AdvisorPlanState),
  foreignNamesById: Map<string, string> = getForeignNameMap(),
): AdvisorPlanState {
  if (hasCompleteSavedPlan(saved)) {
    const complete = saved as AdvisorPlanState;
    const normalizedCoreIds = normalizeSelectedCoreIds(complete.selectedCoreIds);
    const schoolFields = sanitizeSchoolFields(
      getSelectedCoreCodes(normalizedCoreIds),
      complete.schoolCourseCodes,
      complete.schoolCourseSemesters,
      complete.customSchoolCourses,
    );
    return {
      activePresetId: complete.activePresetId === 'preference_auto' ? 'preference_auto' : null,
      selectedCoreIds: normalizedCoreIds,
      preferPracticeCore: false,
      projects: normalizeRestoredProjects(complete.projects),
      foreignCourses: normalizeRestoredForeign(complete.foreignCourses, foreignNamesById),
      ...schoolFields,
      thesisCredits: complete.thesisCredits,
    };
  }

  const fallbackPlan =
    typeof fallbackPlanOrGetter === 'function' ? fallbackPlanOrGetter() : fallbackPlanOrGetter;
  if (!saved || !Array.isArray(saved.selectedCoreIds)) return fallbackPlan;

  const normalizedCoreIds = normalizeSelectedCoreIds(saved.selectedCoreIds);
  const schoolFields = sanitizeSchoolFields(
    getSelectedCoreCodes(normalizedCoreIds),
    Array.isArray(saved.schoolCourseCodes) ? saved.schoolCourseCodes : fallbackPlan.schoolCourseCodes,
    saved.schoolCourseSemesters,
    saved.customSchoolCourses,
  );

  return {
    ...fallbackPlan,
    ...saved,
    activePresetId: saved.activePresetId === 'preference_auto' ? 'preference_auto' : null,
    selectedCoreIds: normalizedCoreIds,
    preferPracticeCore: false,
    projects: Array.isArray(saved.projects)
      ? normalizeRestoredProjects(saved.projects)
      : fallbackPlan.projects,
    foreignCourses: Array.isArray(saved.foreignCourses)
      ? normalizeRestoredForeign(saved.foreignCourses, foreignNamesById)
      : fallbackPlan.foreignCourses,
    ...schoolFields,
  };
}
