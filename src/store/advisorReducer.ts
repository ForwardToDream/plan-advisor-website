import {
  AdvisorPlanState,
  AdvisorSettings,
  CuratedSchoolCourse,
  ForeignEntry,
  ProjectEntry,
  SemesterCode,
  UserPreferences,
} from '../types/advisor';
import { AdvisorRepository, restoreCatalogSchoolCourse } from '../services/advisorRepository';
import {
  autoBalanceSchoolPlan,
  buildDefaultPresetPlan,
  computeCoreCredits,
  CORE_CREDIT_CAP,
  defaultProjectTitle,
  evaluateAdvisorPlan,
  getAllCoreManagedCodes,
  getConflictingSchoolCode,
  getFixedMajorSchoolCodes,
  getLinkedCoreIds,
  isCoreManagedCourseCode,
  isFixedMajorSchoolCourseCode,
  normalizeSelectedCoreIds,
  rebalanceSchoolCoursesForPlan,
  resolveCoreCourse,
  stripExcludedSchoolDuplicates,
} from '../services/smartSolver';
import {
  CloudSyncStatus,
  CloudWorkspacePayload,
  mergePreferencesWithDefaults,
} from '../services/cloudSync';
import { readLocalSnapshot } from './localPersistence';

const LEGACY_PRESET_IDS = new Set([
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

export interface CloudState {
  status: CloudSyncStatus;
  realtime?: boolean;
  revision: number | null;
  updatedAt: string | null;
}

export interface AdvisorState {
  themeMode: 'light' | 'dark';
  plan: AdvisorPlanState;
  settings: AdvisorSettings;
  preferences: UserPreferences;
  cloud: CloudState;
  toast: { open: boolean; message: string; severity: 'success' | 'info' | 'warning' };
}

export type AdvisorAction =
  | { type: 'RESET_TO_DEFAULT_PRESET' }
  | { type: 'TOGGLE_CORE'; coreId: string }
  | { type: 'ADD_PROJECT' }
  | { type: 'UPDATE_PROJECT'; id: string; patch: Partial<ProjectEntry> }
  | { type: 'REMOVE_PROJECT'; id: string }
  | { type: 'ADD_FOREIGN'; entry: Omit<ForeignEntry, 'id'> }
  | { type: 'UPDATE_FOREIGN'; id: string; patch: Partial<ForeignEntry> }
  | { type: 'REMOVE_FOREIGN'; id: string }
  | { type: 'TOGGLE_SCHOOL_COURSE'; code: string; semester?: SemesterCode; course?: CuratedSchoolCourse }
  | { type: 'AUTO_BALANCE_60' }
  | { type: 'REBALANCE_SCHOOL_BY_PREFERENCE' }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<AdvisorSettings> }
  | { type: 'UPDATE_PREFERENCES'; preferences: UserPreferences }
  | { type: 'RESET_PREFERENCES' }
  | { type: 'SET_THESIS_CREDITS'; credits: 10 | 13 }
  | { type: 'TOGGLE_THEME' }
  | { type: 'HYDRATE_CLOUD'; data: CloudWorkspacePayload }
  | {
      type: 'SET_CLOUD_STATUS';
      status: CloudSyncStatus;
      realtime?: boolean;
      revision?: number | null;
      updatedAt?: string | null;
    }
  | { type: 'SHOW_TOAST'; message: string; severity?: 'success' | 'info' | 'warning' }
  | { type: 'CLOSE_TOAST' };

let foreignNameMapCache: Map<string, string> | null = null;
function getForeignNameMap(): Map<string, string> {
  if (!foreignNameMapCache) {
    foreignNameMapCache = new Map(AdvisorRepository.getForeignTrackPool().map(({ id, name }) => [id, name]));
  }
  return foreignNameMapCache;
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
  return customSchoolCourses && typeof customSchoolCourses === 'object'
    ? Object.fromEntries(
        Object.entries(customSchoolCourses).map(([code, course]) => [
          code,
          restoreCatalogSchoolCourse(code, course),
        ]),
      )
    : undefined;
}

export function restoreSavedPlan(
  saved: Partial<AdvisorPlanState> | undefined,
  fallbackPlanOrGetter: AdvisorPlanState | (() => AdvisorPlanState),
  foreignNamesById: Map<string, string> = getForeignNameMap(),
): AdvisorPlanState {
  const coreManagedCodes = getAllCoreManagedCodes();
  const fixedSchoolCodes = getFixedMajorSchoolCodes();
  const sanitizeSchoolFields = (
    codes: string[],
    semesters?: Record<string, SemesterCode>,
    customs?: Record<string, CuratedSchoolCourse>,
  ) => {
    const cleanCodes = stripExcludedSchoolDuplicates(
      codes.filter((code) => !coreManagedCodes.has(code) && !fixedSchoolCodes.has(code)),
    );
    const keepSet = new Set(cleanCodes);
    const cleanSemesters =
      semesters && typeof semesters === 'object'
        ? Object.fromEntries(Object.entries(semesters).filter(([code]) => keepSet.has(code)))
        : undefined;
    const cleanCustoms =
      customs && typeof customs === 'object'
        ? normalizeCustomSchoolCourses(
            Object.fromEntries(Object.entries(customs).filter(([code]) => keepSet.has(code))),
          )
        : undefined;
    return {
      schoolCourseCodes: cleanCodes,
      schoolCourseSemesters:
        cleanSemesters && Object.keys(cleanSemesters).length > 0 ? cleanSemesters : undefined,
      customSchoolCourses:
        cleanCustoms && Object.keys(cleanCustoms).length > 0 ? cleanCustoms : undefined,
    };
  };

  if (hasCompleteSavedPlan(saved)) {
    const complete = saved as AdvisorPlanState;
    const schoolFields = sanitizeSchoolFields(
      complete.schoolCourseCodes,
      complete.schoolCourseSemesters,
      complete.customSchoolCourses,
    );
    return {
      activePresetId: complete.activePresetId === 'preference_auto' ? 'preference_auto' : null,
      selectedCoreIds: normalizeSelectedCoreIds(complete.selectedCoreIds),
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

  const schoolFields = sanitizeSchoolFields(
    Array.isArray(saved.schoolCourseCodes) ? saved.schoolCourseCodes : fallbackPlan.schoolCourseCodes,
    saved.schoolCourseSemesters,
    saved.customSchoolCourses,
  );

  return {
    ...fallbackPlan,
    ...saved,
    activePresetId: saved.activePresetId === 'preference_auto' ? 'preference_auto' : null,
    selectedCoreIds: normalizeSelectedCoreIds(saved.selectedCoreIds),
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

export function loadInitialState(): AdvisorState {
  const foreignNamesById = getForeignNameMap();
  const parsed = readLocalSnapshot();
  const preferences =
    parsed?.preferences && typeof parsed.preferences === 'object'
      ? mergePreferencesWithDefaults(parsed.preferences)
      : AdvisorRepository.getUserPreferences();

  const canRestorePlan = Boolean(
    parsed?.plan &&
      Array.isArray(parsed.plan.selectedCoreIds) &&
      (!parsed.plan.activePresetId || !LEGACY_PRESET_IDS.has(parsed.plan.activePresetId)),
  );
  const plan = canRestorePlan
    ? restoreSavedPlan(parsed!.plan, () => buildDefaultPresetPlan(preferences), foreignNamesById)
    : buildDefaultPresetPlan(preferences);

  let themeMode: 'light' | 'dark' = 'light';
  let settings: AdvisorSettings = {
    autoBalanceSchoolOnPriorityChange: false,
  };
  let cloudRevision: number | null = null;
  let cloudUpdatedAt: string | null = null;

  if (parsed) {
    if (parsed.settings && typeof parsed.settings === 'object') {
      settings = {
        autoBalanceSchoolOnPriorityChange:
          parsed.settings.autoBalanceSchoolOnPriorityChange === true,
      };
    }
    if (parsed.themeMode === 'dark') themeMode = 'dark';
    if (typeof parsed.cloudRevision === 'number') cloudRevision = parsed.cloudRevision;
    if (typeof parsed.cloudUpdatedAt === 'string') cloudUpdatedAt = parsed.cloudUpdatedAt;
  }

  return {
    themeMode,
    plan,
    settings,
    preferences,
    cloud: { status: 'loading', revision: cloudRevision, updatedAt: cloudUpdatedAt },
    toast: { open: false, message: '', severity: 'info' },
  };
}

function applyPriorityPlanChange(
  state: AdvisorState,
  nextPlan: AdvisorPlanState,
  creditChanged = true,
): AdvisorState {
  if (!creditChanged || !state.settings.autoBalanceSchoolOnPriorityChange) {
    return { ...state, plan: nextPlan };
  }
  if (evaluateAdvisorPlan(nextPlan).isExact60) {
    return { ...state, plan: nextPlan };
  }
  const { plan: rebalancedPlan, overflow } = rebalanceSchoolCoursesForPlan(nextPlan, state.preferences);
  if (overflow) {
    return {
      ...state,
      plan: rebalancedPlan,
      toast: {
        open: true,
        message: '优先模块超 60 学分',
        severity: 'warning',
      },
    };
  }
  const after = evaluateAdvisorPlan(rebalancedPlan);
  return {
    ...state,
    plan: rebalancedPlan,
    toast: {
      open: true,
      message: after.isExact60 ? '已自动配平' : `已调整至 ${after.totalMajorCredits} cr`,
      severity: after.isExact60 ? 'success' : 'warning',
    },
  };
}

export function advisorReducer(state: AdvisorState, action: AdvisorAction): AdvisorState {
  switch (action.type) {
    case 'RESET_TO_DEFAULT_PRESET':
      return {
        ...state,
        plan: buildDefaultPresetPlan(state.preferences),
        toast: { open: true, message: '已按偏好重算', severity: 'success' },
      };

    case 'TOGGLE_CORE': {
      const linkedIds = getLinkedCoreIds(action.coreId);
      const linkedSet = new Set(linkedIds);
      const exists = linkedIds.some((id) => state.plan.selectedCoreIds.includes(id));
      if (exists) {
        return applyPriorityPlanChange(state, {
          ...state.plan,
          activePresetId: null,
          selectedCoreIds: state.plan.selectedCoreIds.filter((id) => !linkedSet.has(id)),
        });
      }
      const core = AdvisorRepository.getImCoreCourses().find((c) => c.id === action.coreId);
      if (!core) return state;
      const curCr = computeCoreCredits(state.plan.selectedCoreIds);
      const addCr = resolveCoreCourse(core).credits;
      if (Number((curCr + addCr).toFixed(2)) > CORE_CREDIT_CAP) {
        return {
          ...state,
          toast: {
            open: true,
            message: `核心课上限 ${CORE_CREDIT_CAP} cr`,
            severity: 'warning',
          },
        };
      }
      const nextSelectedCoreIds = normalizeSelectedCoreIds([...state.plan.selectedCoreIds, ...linkedIds]);
      const coreManagedCodes = getAllCoreManagedCodes();
      const nextSemesters = state.plan.schoolCourseSemesters
        ? Object.fromEntries(
            Object.entries(state.plan.schoolCourseSemesters).filter(([code]) => !coreManagedCodes.has(code)),
          )
        : undefined;
      const nextCustomCourses = state.plan.customSchoolCourses
        ? Object.fromEntries(
            Object.entries(state.plan.customSchoolCourses).filter(([code]) => !coreManagedCodes.has(code)),
          )
        : undefined;
      return applyPriorityPlanChange(state, {
        ...state.plan,
        activePresetId: null,
        selectedCoreIds: nextSelectedCoreIds,
        schoolCourseCodes: state.plan.schoolCourseCodes.filter((code) => !coreManagedCodes.has(code)),
        schoolCourseSemesters:
          nextSemesters && Object.keys(nextSemesters).length > 0 ? nextSemesters : undefined,
        customSchoolCourses:
          nextCustomCourses && Object.keys(nextCustomCourses).length > 0 ? nextCustomCourses : undefined,
      });
    }

    case 'ADD_PROJECT': {
      if (state.plan.projects.length >= 5) return state;
      const idx = state.plan.projects.length + 1;
      const next: ProjectEntry = {
        id: `proj-${Date.now()}-${idx}`,
        title: defaultProjectTitle(idx),
        credits: 4,
      };
      return applyPriorityPlanChange(state, {
        ...state.plan,
        activePresetId: null,
        projects: [...state.plan.projects, next],
      });
    }

    case 'UPDATE_PROJECT':
      return applyPriorityPlanChange(
        state,
        {
          ...state.plan,
          activePresetId: null,
          projects: state.plan.projects.map((p) => (p.id === action.id ? { ...p, ...action.patch } : p)),
        },
        action.patch.credits !== undefined,
      );

    case 'REMOVE_PROJECT':
      if (state.plan.projects.length <= 1) return state;
      return applyPriorityPlanChange(state, {
        ...state.plan,
        activePresetId: null,
        projects: state.plan.projects.filter((p) => p.id !== action.id),
      });

    case 'ADD_FOREIGN': {
      const next: ForeignEntry = {
        ...action.entry,
        id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      return applyPriorityPlanChange(state, {
        ...state.plan,
        activePresetId: null,
        foreignCourses: [...state.plan.foreignCourses, next],
      });
    }

    case 'UPDATE_FOREIGN':
      return applyPriorityPlanChange(
        state,
        {
          ...state.plan,
          activePresetId: null,
          foreignCourses: state.plan.foreignCourses.map((f) =>
            f.id === action.id ? { ...f, ...action.patch } : f,
          ),
        },
        action.patch.credits !== undefined,
      );

    case 'REMOVE_FOREIGN':
      return applyPriorityPlanChange(state, {
        ...state.plan,
        activePresetId: null,
        foreignCourses: state.plan.foreignCourses.filter((f) => f.id !== action.id),
      });

    case 'TOGGLE_SCHOOL_COURSE': {
      if (isFixedMajorSchoolCourseCode(action.code)) {
        return {
          ...state,
          toast: {
            open: true,
            message: '该课程为已完成固定课，不可增删',
            severity: 'warning',
          },
        };
      }
      const exists = state.plan.schoolCourseCodes.includes(action.code);
      if (exists) {
        const nextSemesters = { ...(state.plan.schoolCourseSemesters ?? {}) };
        delete nextSemesters[action.code];
        const nextCustom = { ...(state.plan.customSchoolCourses ?? {}) };
        delete nextCustom[action.code];
        return {
          ...state,
          plan: {
            ...state.plan,
            activePresetId: null,
            schoolCourseCodes: state.plan.schoolCourseCodes.filter((c) => c !== action.code),
            schoolCourseSemesters: Object.keys(nextSemesters).length > 0 ? nextSemesters : undefined,
            customSchoolCourses: Object.keys(nextCustom).length > 0 ? nextCustom : undefined,
          },
        };
      }

      if (isCoreManagedCourseCode(action.code)) {
        return {
          ...state,
          toast: {
            open: true,
            message: '该课程属于专业核心课，请在核心课模块选择',
            severity: 'warning',
          },
        };
      }
      if (getConflictingSchoolCode(action.code, state.plan.schoolCourseCodes)) {
        return {
          ...state,
          toast: {
            open: true,
            message: '已选同名互斥课程，请先移出另一版本',
            severity: 'warning',
          },
        };
      }

      const nextSemesters = action.semester
        ? { ...(state.plan.schoolCourseSemesters ?? {}), [action.code]: action.semester }
        : state.plan.schoolCourseSemesters;
      const nextCustom = action.course
        ? { ...(state.plan.customSchoolCourses ?? {}), [action.code]: action.course }
        : state.plan.customSchoolCourses;
      return {
        ...state,
        plan: {
          ...state.plan,
          activePresetId: null,
          schoolCourseCodes: [...state.plan.schoolCourseCodes, action.code],
          schoolCourseSemesters: nextSemesters,
          customSchoolCourses: nextCustom,
        },
      };
    }

    case 'AUTO_BALANCE_60': {
      const { schoolCourseCodes: nextCodes, schoolCourseSemesters: nextSemesters } = autoBalanceSchoolPlan(
        state.plan,
        state.preferences,
      );
      const addedCount = nextCodes.length - state.plan.schoolCourseCodes.length;
      const nextPlan =
        addedCount === 0
          ? state.plan
          : {
              ...state.plan,
              activePresetId: null,
              schoolCourseCodes: nextCodes,
              schoolCourseSemesters: nextSemesters,
            };
      const result = evaluateAdvisorPlan(nextPlan);
      let message = '无法自动补齐 60 学分';
      if (result.creditDelta > 0) {
        message = `已超 ${result.creditDelta} cr`;
      } else if (result.isExact60) {
        message = addedCount > 0 ? '已补齐 60 学分' : '已满 60 学分';
      }
      return {
        ...state,
        plan: nextPlan,
        toast: {
          open: true,
          message,
          severity: result.isExact60 ? 'success' : 'warning',
        },
      };
    }

    case 'REBALANCE_SCHOOL_BY_PREFERENCE': {
      const { plan: rebalancedPlan, overflow } = rebalanceSchoolCoursesForPlan(state.plan, state.preferences);
      if (overflow) {
        return {
          ...state,
          plan: rebalancedPlan,
          toast: {
            open: true,
            message: '优先模块超 60 学分',
            severity: 'warning',
          },
        };
      }
      const after = evaluateAdvisorPlan(rebalancedPlan);
      return {
        ...state,
        plan: rebalancedPlan,
        toast: {
          open: true,
          message: after.isExact60 ? '已重排校内课' : `已调整至 ${after.totalMajorCredits} cr`,
          severity: after.isExact60 ? 'success' : 'warning',
        },
      };
    }

    case 'UPDATE_SETTINGS': {
      const nextSettings = { ...state.settings, ...action.patch };
      if (action.patch.autoBalanceSchoolOnPriorityChange === true && !evaluateAdvisorPlan(state.plan).isExact60) {
        return applyPriorityPlanChange({ ...state, settings: nextSettings }, state.plan, true);
      }
      return {
        ...state,
        settings: nextSettings,
      };
    }

    case 'UPDATE_PREFERENCES':
      return {
        ...state,
        preferences: action.preferences,
      };

    case 'RESET_PREFERENCES':
      return {
        ...state,
        preferences: AdvisorRepository.getUserPreferences(),
        toast: { open: true, message: '已恢复默认偏好', severity: 'info' },
      };

    case 'SET_THESIS_CREDITS':
      return applyPriorityPlanChange(state, {
        ...state.plan,
        activePresetId: null,
        thesisCredits: action.credits,
      });

    case 'TOGGLE_THEME':
      return { ...state, themeMode: state.themeMode === 'light' ? 'dark' : 'light' };

    case 'HYDRATE_CLOUD': {
      const nextPreferences = action.data.preferences
        ? mergePreferencesWithDefaults(action.data.preferences)
        : state.preferences;
      const nextPlan = restoreSavedPlan(action.data.plan, () => buildDefaultPresetPlan(nextPreferences));
      const nextSettings: AdvisorSettings = action.data.settings
        ? {
            autoBalanceSchoolOnPriorityChange:
              action.data.settings.autoBalanceSchoolOnPriorityChange === true,
          }
        : state.settings;
      return {
        ...state,
        plan: nextPlan,
        settings: nextSettings,
        preferences: nextPreferences,
        cloud: {
          status: 'synced',
          realtime: state.cloud.realtime,
          revision: action.data.revision,
          updatedAt: action.data.updatedAt,
        },
      };
    }

    case 'SET_CLOUD_STATUS':
      return {
        ...state,
        cloud: {
          status: action.status,
          realtime: action.realtime !== undefined ? action.realtime : state.cloud.realtime,
          revision: action.revision !== undefined ? action.revision : state.cloud.revision,
          updatedAt: action.updatedAt !== undefined ? action.updatedAt : state.cloud.updatedAt,
        },
      };

    case 'SHOW_TOAST':
      return { ...state, toast: { open: true, message: action.message, severity: action.severity ?? 'info' } };

    case 'CLOSE_TOAST':
      return { ...state, toast: { ...state.toast, open: false } };

    default:
      return state;
  }
}
