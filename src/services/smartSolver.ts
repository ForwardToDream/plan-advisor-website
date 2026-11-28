export {
  FIXED_MAJOR_SCHOOL_COURSES,
  FIXED_MAJOR_SCHOOL_CREDITS,
  FIXED_MAJOR_SCHOOL_OVERLAP_CREDITS,
  FIXED_MAJOR_SCHOOL_PRACTICE_CREDITS,
  IM_OVERLAP_RANKING_MIN_CREDITS,
  PRACTICE_MIN_CREDITS,
  SCHOOL_MUTUAL_EXCLUSION_GROUPS,
  defaultProjectTitle,
  getConflictingSchoolCode,
  getFixedMajorSchoolCodes,
  getFixedMajorSchoolCourse,
  getSchoolConflictCodes,
  isCreditDisplayPass,
  isFixedMajorSchoolCourseCode,
  sanitizeUserCoreCodes,
  stripExcludedSchoolDuplicates,
  type FixedMajorSchoolCourse,
} from './solver/constants';
export {
  autoBalanceSchoolPlan,
  rebalanceSchoolCoursesForPlan,
} from './solver/schoolOptimizer';
export { buildDefaultPresetPlan } from './solver/presetBuilder';
export { evaluateAdvisorPlan } from './solver/planEvaluator';
