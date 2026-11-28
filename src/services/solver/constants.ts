import { CuratedSchoolCourse, ImCoreCourse, SemesterCode } from '../../types/advisor';
import { AdvisorRepository } from '../advisorRepository';

export const CORE_CREDIT_CAP = 10.0;
export const PERSONALIZED_CREDIT_CAP = 50.0;
export const PRACTICE_MIN_CREDITS = 37.5; // 150 * 25%
export const IM_OVERLAP_RANKING_MIN_CREDITS = 90.0;
export const CREDIT_DISPLAY_MIN = 59.99;
export const CREDIT_DISPLAY_MAX = 60.51;

/** Visual pass check allowing 60.0–60.5 credits without error while keeping solver math strict at 60.0. */
export function isCreditDisplayPass(totalMajorCredits: number): boolean {
  return totalMajorCredits >= CREDIT_DISPLAY_MIN && totalMajorCredits <= CREDIT_DISPLAY_MAX;
}

export interface FixedCoreCourse {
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

/** Fixed completed core courses counted inside the 10-credit core cap and 60-credit major module. */
export const FIXED_CORE_COURSES: readonly FixedCoreCourse[] = [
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

export const FIXED_CORE_CREDITS = Number(
  FIXED_CORE_COURSES.reduce((sum, c) => sum + c.credits, 0).toFixed(2),
);
export const FIXED_CORE_PRACTICE_CREDITS = Number(
  FIXED_CORE_COURSES.reduce((sum, c) => sum + c.practiceCredits, 0).toFixed(2),
);
export const FIXED_CORE_OVERLAP_CREDITS = Number(
  FIXED_CORE_COURSES.reduce((sum, c) => sum + (c.countsAsImOverlap ? c.credits : 0), 0).toFixed(2),
);

const FIXED_CORE_CODES = new Set(FIXED_CORE_COURSES.map((c) => c.code));
const FIXED_CORE_BY_CODE = new Map(FIXED_CORE_COURSES.map((c) => [c.code, c]));

export function getFixedCoreCodes(): Set<string> {
  return FIXED_CORE_CODES;
}

export function isFixedCoreCourseCode(code: string): boolean {
  return FIXED_CORE_CODES.has(code);
}

export function getFixedCoreCourse(code: string): FixedCoreCourse | undefined {
  return FIXED_CORE_BY_CODE.get(code);
}

/** Non-core school course groups that represent the same underlying course and cannot both be selected. */
export const SCHOOL_MUTUAL_EXCLUSION_GROUPS: readonly (readonly string[])[] = [
  ['1000305410960', '2040330079'], // 智能车辆环境感知技术（本科 2-2 ↔ 本研衔接 3-2）
];

export function defaultProjectTitle(projectNumber: number): string {
  return `专项课题${projectNumber}`;
}

/** Keep valid core IDs in canonical imCoreCourses.json order without duplicates. */
export function normalizeSelectedCoreIds(selectedCoreIds: Iterable<string>): string[] {
  const selectedSet = new Set(selectedCoreIds);
  return AdvisorRepository.getImCoreCourses()
    .filter((c) => selectedSet.has(c.id))
    .map((c) => c.id);
}

/** Resolve selected selectable IM core IDs into course definitions. */
export function resolveSelectedCoreCourses(selectedCoreIds: Iterable<string>): ImCoreCourse[] {
  const selectedSet = new Set(selectedCoreIds);
  return AdvisorRepository.getImCoreCourses().filter((c) => selectedSet.has(c.id));
}

let cachedCoreManagedCodes: Set<string> | null = null;

/** Return all 16 core-managed course codes (1 fixed + 15 selectable). */
export function getAllCoreManagedCodes(): Set<string> {
  if (!cachedCoreManagedCodes) {
    const codes = new Set<string>(FIXED_CORE_CODES);
    for (const core of AdvisorRepository.getImCoreCourses()) {
      codes.add(core.code);
    }
    cachedCoreManagedCodes = codes;
  }
  return cachedCoreManagedCodes;
}

export function isCoreManagedCourseCode(code: string): boolean {
  return getAllCoreManagedCodes().has(code);
}

/** Return fixed core codes plus currently selected core course codes (mutually exclusive with school courses). */
export function getSelectedCoreCodes(selectedCoreIds: Iterable<string>): Set<string> {
  return new Set([...FIXED_CORE_CODES, ...normalizeSelectedCoreIds(selectedCoreIds)]);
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

/** Compute total core credits including fixed completed core courses against CORE_CREDIT_CAP. */
export function computeCoreCredits(selectedCoreIds: Iterable<string>): number {
  let sum = FIXED_CORE_CREDITS;
  for (const core of resolveSelectedCoreCourses(selectedCoreIds)) {
    sum += core.credits;
  }
  return Number(sum.toFixed(2));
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
