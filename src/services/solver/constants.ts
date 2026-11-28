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

/** Fixed completed courses counted inside the 60-credit major module (cannot be added or removed). */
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

/** Non-core school course groups that represent the same underlying course and cannot both be selected. */
export const SCHOOL_MUTUAL_EXCLUSION_GROUPS: readonly (readonly string[])[] = [
  ['1000305410960', '2040330079'], // 智能车辆环境感知技术（本科 2-2 ↔ 本研衔接 3-2）
];

export interface AuthoritativeCoreGroup {
  groupKey: string;
  code: string;
  name: string;
  credits: number;
  lecHrs: number | null;
  sem: SemesterCode;
  zeroLec: boolean;
  members: ImCoreCourse[];
}

export function defaultProjectTitle(projectNumber: number): string {
  return `专项课题${projectNumber}`;
}

/** Resolve authoritative Future Tech （未） credits and schedule for an IM core course. */
export function resolveCoreCourse(core: ImCoreCourse) {
  return {
    code: core.futureCode,
    name: core.futureName,
    credits: core.futureCredits,
    lecHrs: core.futureLecHrs,
    sem: core.futureSem,
    zeroLec: Boolean(core.futureZeroLec),
    mergedGroupId: core.mergedGroupId,
  };
}

/** Return all core IDs linked to `coreId` (both members for a 2-in-1 merged course). */
export function getLinkedCoreIds(coreId: string): string[] {
  const cores = AdvisorRepository.getImCoreCourses();
  const target = cores.find((c) => c.id === coreId);
  if (!target?.mergedGroupId) return [coreId];
  return cores.filter((c) => c.mergedGroupId === target.mergedGroupId).map((c) => c.id);
}

/** Expand partial merged pairs and preserve canonical order of selected IM core IDs. */
export function normalizeSelectedCoreIds(selectedCoreIds: Iterable<string>): string[] {
  const rawSet = new Set(selectedCoreIds);
  const expanded = new Set<string>();
  const cores = AdvisorRepository.getImCoreCourses();
  for (const core of cores) {
    if (!rawSet.has(core.id)) continue;
    for (const linkedId of getLinkedCoreIds(core.id)) {
      expanded.add(linkedId);
    }
  }
  return cores.filter((c) => expanded.has(c.id)).map((c) => c.id);
}

/** Return the 7 distinct authoritative （未） core course groups mapped from the 8 IM core entries. */
export function getAuthoritativeCoreGroups(): AuthoritativeCoreGroup[] {
  const groups = new Map<string, AuthoritativeCoreGroup>();
  for (const core of AdvisorRepository.getImCoreCourses()) {
    const existing = groups.get(core.futureCode);
    if (existing) {
      existing.members.push(core);
    } else {
      groups.set(core.futureCode, {
        groupKey: core.mergedGroupId ?? core.id,
        code: core.futureCode,
        name: core.futureName,
        credits: core.futureCredits,
        lecHrs: core.futureLecHrs,
        sem: core.futureSem,
        zeroLec: Boolean(core.futureZeroLec),
        members: [core],
      });
    }
  }
  return Array.from(groups.values());
}

/** Resolve selected IM core IDs into deduplicated authoritative （未） course groups. */
export function resolveSelectedCoreCourses(selectedCoreIds: Iterable<string>): AuthoritativeCoreGroup[] {
  const selectedSet = new Set(normalizeSelectedCoreIds(selectedCoreIds));
  return getAuthoritativeCoreGroups().filter((group) =>
    group.members.some((member) => selectedSet.has(member.id)),
  );
}

let cachedCoreManagedCodes: Set<string> | null = null;

/** Return all 15 core-related course codes (8 original + 7 authoritative （未）) banned from school pool. */
export function getAllCoreManagedCodes(): Set<string> {
  if (!cachedCoreManagedCodes) {
    const codes = new Set<string>();
    for (const core of AdvisorRepository.getImCoreCourses()) {
      codes.add(core.regularCode);
      codes.add(core.futureCode);
    }
    cachedCoreManagedCodes = codes;
  }
  return cachedCoreManagedCodes;
}

export function isCoreManagedCourseCode(code: string): boolean {
  return getAllCoreManagedCodes().has(code);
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

/** Compute authoritative selected core credits (merged pairs counted once). */
export function computeCoreCredits(selectedCoreIds: string[]): number {
  let sum = 0;
  for (const group of resolveSelectedCoreCourses(selectedCoreIds)) {
    sum += group.credits;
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
