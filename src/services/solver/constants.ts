import { CuratedSchoolCourse, SemesterCode } from '../../types/advisor';
import { AdvisorRepository } from '../advisorRepository';
import { ph } from '../placeholderUtils';

export const PRACTICE_MIN_CREDITS = 37.5; // 150 * 25%
export const IM_OVERLAP_RANKING_MIN_CREDITS = 90.0;
const CREDIT_DISPLAY_MIN = 59.99;
const CREDIT_DISPLAY_MAX = 60.51;

/** Visual pass check allowing 60.0–60.5 credits without error while keeping solver math strict at 60.0. */
export function isCreditDisplayPass(totalMajorCredits: number): boolean {
  return totalMajorCredits >= CREDIT_DISPLAY_MIN && totalMajorCredits <= CREDIT_DISPLAY_MAX;
}

export interface FixedMajorSchoolCourse {
  code: string;
  name: string;
  credits: number;
  sem: SemesterCode;
  termLabel: string;
  lecHrs: number;
  practiceCredits: number;
  countsAsImOverlap: boolean;
  attr: string;
  colleges: string[];
}

/** Fixed completed school courses counted inside the 60-credit major module (cannot be added or removed). */
export const FIXED_MAJOR_SCHOOL_COURSES: readonly FixedMajorSchoolCourse[] = [
  {
    code: '1000326411010',
    name: '理论力学C',
    credits: 3.0,
    sem: '1-1~2-1',
    termLabel: '大一～大二上',
    lecHrs: 48,
    practiceCredits: 0,
    countsAsImOverlap: true,
    attr: '本科必修',
    colleges: ['力学与航空航天学院'],
  },
];

export const FIXED_MAJOR_SCHOOL_CREDITS = Number(
  FIXED_MAJOR_SCHOOL_COURSES.reduce((sum, c) => sum + c.credits, 0).toFixed(2),
);
export const FIXED_MAJOR_SCHOOL_PRACTICE_CREDITS = Number(
  FIXED_MAJOR_SCHOOL_COURSES.reduce((sum, c) => sum + c.practiceCredits, 0).toFixed(2),
);
export const FIXED_MAJOR_SCHOOL_OVERLAP_CREDITS = Number(
  FIXED_MAJOR_SCHOOL_COURSES.reduce((sum, c) => sum + (c.countsAsImOverlap ? c.credits : 0), 0).toFixed(2),
);

const FIXED_MAJOR_SCHOOL_CODES = new Set(FIXED_MAJOR_SCHOOL_COURSES.map((c) => c.code));
const FIXED_MAJOR_SCHOOL_BY_CODE = new Map(FIXED_MAJOR_SCHOOL_COURSES.map((c) => [c.code, c]));

export function getFixedMajorSchoolCodes(): Set<string> {
  return FIXED_MAJOR_SCHOOL_CODES;
}

export function isFixedMajorSchoolCourseCode(code: string): boolean {
  return FIXED_MAJOR_SCHOOL_CODES.has(code);
}

export function getFixedMajorSchoolCourse(code: string): FixedMajorSchoolCourse | undefined {
  return FIXED_MAJOR_SCHOOL_BY_CODE.get(code);
}

/** Keep deduplicated user-designated core codes limited to active or fixed school courses. */
export function sanitizeUserCoreCodes(
  coreCodes: Iterable<string>,
  schoolCourseCodes: Iterable<string>,
): string[] {
  const allowed = new Set<string>(FIXED_MAJOR_SCHOOL_CODES);
  for (const code of schoolCourseCodes) allowed.add(code);
  const result: string[] = [];
  const seen = new Set<string>();
  for (const code of coreCodes) {
    if (!allowed.has(code) || seen.has(code)) continue;
    seen.add(code);
    result.push(code);
  }
  return result;
}

/** Non-core school course groups that represent the same underlying course and cannot both be selected. */
export const SCHOOL_MUTUAL_EXCLUSION_GROUPS: readonly (readonly string[])[] = [
  ['1000305410960', '2040330079'], // 智能车辆环境感知技术（本科 2-2 ↔ 本研衔接 3-2）
];

export function defaultProjectTitle(projectNumber: number): string {
  return `课题${projectNumber}——${ph('generic')}`;
}

/** Return school codes that conflict with already selected mutually exclusive school courses. */
export function getSchoolConflictCodes(selectedSchoolCodes: Iterable<string>): Set<string> {
  const selected = new Set(selectedSchoolCodes);
  const conflicts = new Set<string>();
  for (const group of SCHOOL_MUTUAL_EXCLUSION_GROUPS) {
    if (group.some((code) => selected.has(code))) {
      for (const code of group) {
        if (!selected.has(code)) {
          conflicts.add(code);
        }
      }
    }
  }
  return conflicts;
}

/** Return the conflicting already-selected school code if adding `code` violates mutual exclusion. */
export function getConflictingSchoolCode(
  code: string,
  selectedSchoolCodes: Iterable<string>,
): string | undefined {
  const selected = new Set(selectedSchoolCodes);
  for (const group of SCHOOL_MUTUAL_EXCLUSION_GROUPS) {
    if (!group.includes(code)) continue;
    const match = group.find((other) => other !== code && selected.has(other));
    if (match) return match;
  }
  return undefined;
}

/** Keep at most one course from each mutual-exclusion group (preserving first occurrence). */
export function stripExcludedSchoolDuplicates(codes: Iterable<string>): string[] {
  const seenGroups = new Set<number>();
  const result: string[] = [];
  for (const code of codes) {
    const groupIdx = SCHOOL_MUTUAL_EXCLUSION_GROUPS.findIndex((g) => g.includes(code));
    if (groupIdx >= 0) {
      if (seenGroups.has(groupIdx)) continue;
      seenGroups.add(groupIdx);
    }
    result.push(code);
  }
  return result;
}

export function getFixedNonMajorLoad(includeFixed: boolean): Record<SemesterCode, number> {
  const load: Record<SemesterCode, number> = {
    '1-1~2-1': 0, '2-2': 0, '2-3': 0, '3-1': 0, '3-2': 0, '3-3': 0, '4-1': 0, '4-2': 0, 跨学期: 0,
  };
  if (!includeFixed) return load;
  for (const item of AdvisorRepository.getStudentBrief().remainingFixedNonMajor) {
    const sem = item.sem as SemesterCode;
    load[sem] = Number(((load[sem] ?? 0) + item.credits).toFixed(2));
  }
  return load;
}

export function getCourseOptions(course: CuratedSchoolCourse): SemesterCode[] {
  return course.sems && course.sems.length > 0 ? course.sems : [course.sem];
}
