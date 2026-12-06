import { resolveProjectSemester } from '../data/attachment3Presets';
import {
  AdvisorPlanState,
  CuratedSchoolCourse,
  ProjectEntry,
  SemesterCode,
} from '../types/advisor';
import { AdvisorRepository, restoreCatalogSchoolCourse } from '../services/advisorRepository';
import {
  defaultProjectTitle,
  getFixedMajorSchoolCodes,
  sanitizeUserCoreCodes,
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

const LEGACY_GENERIC_PROJECT_TITLE_RE = /^专项课题\d+$/;

function normalizeRestoredProjects(projects: AdvisorPlanState['projects']): ProjectEntry[] {
  return projects.map((project, index) => ({
    id: project.id,
    title:
      (project.id === 'proj-1' && 'stages' in project && LEGACY_PRESET_PROJECT_TITLES.has(project.title)) ||
      LEGACY_GENERIC_PROJECT_TITLE_RE.test(project.title)
        ? defaultProjectTitle(index + 1)
        : project.title,
    credits: project.credits,
    sem: resolveProjectSemester(project, index),
    ...(project.trackType ? { trackType: project.trackType } : {}),
    ...(project.content !== undefined ? { content: project.content } : {}),
    ...(project.objectives !== undefined ? { objectives: project.objectives } : {}),
    ...(project.resources !== undefined ? { resources: project.resources } : {}),
    ...(Array.isArray(project.stages) ? { stages: project.stages } : {}),
    ...(project.expectedOutcomes !== undefined ? { expectedOutcomes: project.expectedOutcomes } : {}),
    ...(project.deliverables !== undefined ? { deliverables: project.deliverables } : {}),
    ...(project.completionCriteria !== undefined ? { completionCriteria: project.completionCriteria } : {}),
  }));
}

function normalizeRestoredForeign(
  foreignCourses: AdvisorPlanState['foreignCourses'],
  foreignNamesById: Map<string, string>,
) {
  return foreignCourses.map((course) => {
    if (!course.catalogId) return course;
    const name = foreignNamesById.get(course.catalogId);
    if (name) {
      return { ...course, name };
    }
    // Strip stale catalogId from retired courses so they stay editable as custom foreign entries
    const { catalogId: _retiredCatalogId, ...customRest } = course;
    return customRest;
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

function sanitizeSchoolAndCoreFields(
  savedCoreIds: Iterable<string>,
  rawSchoolCodes: string[],
  semesters?: Record<string, SemesterCode>,
  customs?: Record<string, CuratedSchoolCourse>,
) {
  const fixedSchoolCodes = getFixedMajorSchoolCodes();
  const knownSchoolCodes = new Set(AdvisorRepository.getCuratedSchoolPool().map((c) => c.code));
  const mergedSchoolCodes = [...rawSchoolCodes];
  for (const code of savedCoreIds) {
    if (
      !fixedSchoolCodes.has(code) &&
      !mergedSchoolCodes.includes(code) &&
      (knownSchoolCodes.has(code) || Boolean(customs?.[code]))
    ) {
      mergedSchoolCodes.push(code);
    }
  }
  const cleanCodes = stripExcludedSchoolDuplicates(
    mergedSchoolCodes.filter((code) => !fixedSchoolCodes.has(code)),
  );
  const keepSet = new Set(cleanCodes);
  return {
    selectedCoreIds: sanitizeUserCoreCodes(savedCoreIds, cleanCodes),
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
    const fields = sanitizeSchoolAndCoreFields(
      complete.selectedCoreIds,
      complete.schoolCourseCodes,
      complete.schoolCourseSemesters,
      complete.customSchoolCourses,
    );
    return {
      activePresetId: complete.activePresetId === 'preference_auto' ? 'preference_auto' : null,
      preferPracticeCore: false,
      projects: normalizeRestoredProjects(complete.projects),
      foreignCourses: normalizeRestoredForeign(complete.foreignCourses, foreignNamesById),
      ...fields,
      thesisCredits: complete.thesisCredits,
    };
  }

  const fallbackPlan =
    typeof fallbackPlanOrGetter === 'function' ? fallbackPlanOrGetter() : fallbackPlanOrGetter;
  if (!saved || !Array.isArray(saved.selectedCoreIds)) return fallbackPlan;

  const fields = sanitizeSchoolAndCoreFields(
    saved.selectedCoreIds,
    Array.isArray(saved.schoolCourseCodes) ? saved.schoolCourseCodes : fallbackPlan.schoolCourseCodes,
    saved.schoolCourseSemesters,
    saved.customSchoolCourses,
  );

  return {
    ...fallbackPlan,
    ...saved,
    activePresetId: saved.activePresetId === 'preference_auto' ? 'preference_auto' : null,
    preferPracticeCore: false,
    projects: Array.isArray(saved.projects)
      ? normalizeRestoredProjects(saved.projects)
      : fallbackPlan.projects,
    foreignCourses: Array.isArray(saved.foreignCourses)
      ? normalizeRestoredForeign(saved.foreignCourses, foreignNamesById)
      : fallbackPlan.foreignCourses,
    ...fields,
  };
}
