import type { ForeignTrackCourse, ResolvedForeignSyllabus, SyllabusField } from '../types/advisor';

function chooseField<T extends string | string[]>(official: T | undefined, local: T): SyllabusField<T> {
  return official?.length
    ? { value: official, source: 'official' }
    : { value: local, source: 'localDraft' };
}

export function resolveForeignSyllabus(course: ForeignTrackCourse): ResolvedForeignSyllabus {
  const official = course.officialSyllabus;
  return {
    sourceUrl: official?.sourceUrl,
    term: official?.term,
    references: official?.references,
    instructor: chooseField(official?.instructor, course.instructor),
    summary: chooseField(official?.summary, course.summary),
    topics: chooseField(official?.topics, course.topics),
    hours: chooseField(official?.hours, `视频 ${course.videoHours}h · 实践 ${course.practiceHours}h`),
    assessment: chooseField(official?.assessment, course.assessmentNote),
  };
}
