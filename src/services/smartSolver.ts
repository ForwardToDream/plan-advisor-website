export {
  CORE_CREDIT_CAP,
  FIXED_CORE_COURSES,
  FIXED_CORE_CREDITS,
  FIXED_CORE_OVERLAP_CREDITS,
  FIXED_CORE_PRACTICE_CREDITS,
  IM_OVERLAP_RANKING_MIN_CREDITS,
  PERSONALIZED_CREDIT_CAP,
  PRACTICE_MIN_CREDITS,
  SCHOOL_MUTUAL_EXCLUSION_GROUPS,
  computeCoreCredits,
  defaultProjectTitle,
  getAllCoreManagedCodes,
  getConflictingSchoolCode,
  getFixedCoreCodes,
  getFixedCoreCourse,
  getSchoolConflictCodes,
  getSelectedCoreCodes,
  isCoreManagedCourseCode,
  isCreditDisplayPass,
  isFixedCoreCourseCode,
  normalizeSelectedCoreIds,
  resolveSelectedCoreCourses,
  stripExcludedSchoolDuplicates,
  type FixedCoreCourse,
} from './solver/constants';
export {
  autoBalanceSchoolPlan,
  rebalanceSchoolCoursesForPlan,
} from './solver/schoolOptimizer';
export { buildDefaultPresetPlan } from './solver/presetBuilder';
export { evaluateAdvisorPlan } from './solver/planEvaluator';
