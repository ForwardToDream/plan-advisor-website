import { AdvisorRepository, getSchoolCourseWeight } from '../../../services/advisorRepository';
import type { CourseCatalogRecord } from '../../../services/courseCatalog';
import type { CuratedSchoolCourse, SemesterCode, UserPreferences } from '../../../types/advisor';

export type SchoolDialogView = 'plan' | 'foreign' | 'catalog' | 'unlinked';

export interface SchoolCourseListItem {
  code: string;
  name: string;
  summary: string;
}

export const PLAN_SEMESTERS: SemesterCode[] = ['2-2', '2-3', '3-1', '3-2', '3-3', '4-1', '4-2'];
export const PAGE_SIZE = 36;

const PLAN_SEMESTER_SET = new Set<string>(PLAN_SEMESTERS);
const GENERIC_SEMESTER_MAP: Record<string, SemesterCode[]> = {
  '春季(第2学期)': ['2-2', '3-2', '4-2'],
  '秋季(第1学期)': ['3-1', '4-1'],
  '夏季(第3学期)': ['2-3', '3-3'],
};

/** Expands catalog semester labels (both specific codes and generic terms) into plan semester codes. */
export function expandCatalogSemesters(semesters: string[]): SemesterCode[] {
  const expanded: SemesterCode[] = [];
  for (const s of semesters) {
    if (PLAN_SEMESTER_SET.has(s)) {
      expanded.push(s as SemesterCode);
    } else if (s in GENERIC_SEMESTER_MAP) {
      expanded.push(...GENERIC_SEMESTER_MAP[s]);
    }
  }
  return [...new Set(expanded)];
}

/** Picks the target placement semester for an added catalog course. */
export function resolveCatalogTargetSemester(
  semesters: string[],
  selectedSemester: SemesterCode | '',
  initialSemester?: SemesterCode,
): SemesterCode {
  if (selectedSemester) return selectedSemester;
  const expanded = expandCatalogSemesters(semesters);
  if (expanded.length > 0) return expanded[0];
  return initialSemester ?? '3-1';
}

/** Converts a catalog detail record into a curated school course entry for the chosen semester. */
export function buildCustomSchoolCourse(
  record: CourseCatalogRecord,
  targetSem: SemesterCode,
): CuratedSchoolCourse {
  const rawLec = record.summary.lecture_hours;
  const lecHrs = typeof rawLec === 'number' ? rawLec : null;
  const zeroLec = record.summary.practice_credit_eligible === true;
  const isEnglish =
    record.summary.is_english === true ||
    record.name.includes('全英文') ||
    record.name.includes('英文授课');
  const colleges =
    record.offeringColleges.length > 0 ? record.offeringColleges : record.curriculumColleges;
  const programs = Array.isArray(record.summary.programs)
    ? record.summary.programs.map(String)
    : [];
  const countsAsImOverlap =
    AdvisorRepository.getFutureImCurriculumTag(record.code) !== null ||
    programs.some((program) => program.includes('智能制造工程（未来技术班）'));
  const isGradBridging =
    /^[23]/.test(record.code) ||
    Boolean(record.level && (record.level.includes('研') || record.level.includes('博')));

  return {
    code: record.code,
    name: record.name,
    level: record.level ?? '本科',
    credits: record.credits ?? 0,
    lecHrs,
    zeroLec,
    courseAttr: typeof record.summary.course_attr === 'string' ? record.summary.course_attr : null,
    isEnglish,
    sem: targetSem,
    isSummerOnly: targetSem === '2-3' || targetSem === '3-3',
    colleges,
    countsAsImOverlap,
    isGradBridging,
  };
}

export function matchesSearchTerms(values: string[], normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  return values.some((value) => value.toLowerCase().includes(normalizedQuery));
}

function curriculumTagRank(code: string): number {
  const tag = AdvisorRepository.getFutureImCurriculumTag(code);
  return tag === 'required' ? 0 : tag === 'elective' ? 1 : 2;
}

/** Sorts school courses by Future-IM curriculum tag priority, then descending user weight. */
export function createCourseRankComparator(preferences: UserPreferences) {
  return (a: { code: string }, b: { code: string }) =>
    curriculumTagRank(a.code) - curriculumTagRank(b.code) ||
    getSchoolCourseWeight(preferences, b.code) - getSchoolCourseWeight(preferences, a.code);
}
