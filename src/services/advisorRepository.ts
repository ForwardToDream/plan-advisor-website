import imCoreCoursesJson from '../data/imCoreCourses.json';
import curatedSchoolPoolJson from '../data/curatedSchoolPool.json';
import foreignTrackPoolJson from '../data/foreignTrackPool.json';
import schoolCollegesJson from '../data/schoolColleges.json';
import studentBriefJson from '../data/studentBrief.json';
import futureImCurriculumJson from '../data/futureImCurriculum.json';
import userPreferencesJson from '../data/userPreferences.json';
import schoolCourseRestoreFacts from '../data/schoolCourseRestoreFacts.json';

import {
  CuratedSchoolCourse,
  ForeignTrackCourse,
  FutureImCurriculumTag,
  ImCoreCourse,
  UserPreferences,
} from '../types/advisor';

const schoolCoursesByCode = new Map(curatedSchoolPoolJson.map((course) => [course.code, course]));
const foreignCoursesById = new Map(
  (foreignTrackPoolJson as ForeignTrackCourse[]).map((course) => [course.id, course]),
);
const collegeAbbreviations = new Map(Object.entries(schoolCollegesJson.abbreviations));
const courseColleges = new Map(Object.entries(schoolCollegesJson.courseColleges));
const futureImRequiredCodes = new Set(futureImCurriculumJson.required);
const futureImElectiveCodes = new Set(futureImCurriculumJson.elective);
const verifiedPracticeCodes = new Set(schoolCourseRestoreFacts.practiceCodes);
const unknownLectureCodes = new Set(schoolCourseRestoreFacts.unknownLectureCodes);
const refreshedSchoolFacts = new Map(Object.entries(schoolCourseRestoreFacts.updatedCourses));

export function restoreCatalogSchoolCourse(code: string, saved: CuratedSchoolCourse): CuratedSchoolCourse {
  const facts = refreshedSchoolFacts.get(code);
  const zeroLec = verifiedPracticeCodes.has(code);
  if (facts) {
    const [name, credits, lecHrs, courseAttr] = facts;
    return {
      ...saved,
      name: String(name),
      credits: typeof credits === 'number' ? credits : 0,
      lecHrs: typeof lecHrs === 'number' ? lecHrs : null,
      courseAttr: typeof courseAttr === 'string' ? courseAttr : null,
      zeroLec,
    };
  }
  return { ...saved, lecHrs: unknownLectureCodes.has(code) ? null : saved.lecHrs ?? null, zeroLec };
}

export function getSchoolCourseWeight(prefs: UserPreferences, code: string): number {
  const entry = prefs.futureImCourseWeights[code];
  return entry?.weight ?? prefs.nonGeneralDefaultWeight;
}

export function getForeignCourseWeight(prefs: UserPreferences, id: string): number {
  const entry = prefs.foreignCourseWeights[id];
  if (typeof entry === 'number') return entry;
  return entry?.weight ?? 0;
}

export const AdvisorRepository = {
  getImCoreCourses(): ImCoreCourse[] {
    return imCoreCoursesJson as ImCoreCourse[];
  },
  getCuratedSchoolPool(): CuratedSchoolCourse[] {
    return curatedSchoolPoolJson as CuratedSchoolCourse[];
  },
  getSchoolCourseCollege(code: string, fallbackColleges?: string[]) {
    const colleges = schoolCoursesByCode.get(code)?.colleges ?? fallbackColleges ?? [];
    // Multiple curriculum listings do not identify which college teaches the course.
    const name = courseColleges.get(code) ?? (colleges.length === 1 ? colleges[0] : undefined);
    const abbreviation = name ? (collegeAbbreviations.get(name) ?? name.slice(0, 1)) : undefined;
    return name && abbreviation ? { name, abbreviation } : undefined;
  },
  getForeignTrackPool(): ForeignTrackCourse[] {
    return foreignTrackPoolJson as ForeignTrackCourse[];
  },
  getForeignCourseById(id: string): ForeignTrackCourse | undefined {
    return foreignCoursesById.get(id);
  },
  getStudentBrief() {
    return studentBriefJson;
  },
  getFutureImCurriculumTag(code: string): FutureImCurriculumTag {
    if (futureImRequiredCodes.has(code)) return 'required';
    if (futureImElectiveCodes.has(code)) return 'elective';
    return null;
  },
  getUserPreferences(): UserPreferences {
    return userPreferencesJson as UserPreferences;
  },
  getCoursePreferenceWeight(code: string): number {
    return getSchoolCourseWeight(userPreferencesJson as UserPreferences, code);
  },
  getForeignCoursePreferenceWeight(id: string): number {
    return getForeignCourseWeight(userPreferencesJson as UserPreferences, id);
  },
};
