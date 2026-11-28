import { AdvisorRepository } from './advisorRepository';
import {
  buildAttachment4Syllabus,
  buildCustomAttachment4Syllabus,
} from './foreignSyllabus';
import { AdvisorPlanState, EvaluatedPlan } from '../types/advisor';

/** Build clean, complete JSON payload recording the entire configured curriculum plan and full Attachment 4 syllabi. */
export function buildPlanExportJson(plan: AdvisorPlanState, evaluated: EvaluatedPlan) {
  const customForeignById = new Map(plan.foreignCourses.map((f) => [f.id, f]));
  const attachment4Syllabi = evaluated.courses
    .filter((c) => c.bucket === 'foreign_new')
    .map((c) => {
      const catalog = AdvisorRepository.getForeignCourseById(c.code);
      if (catalog) {
        return buildAttachment4Syllabus(catalog, c.credits, c.sem);
      }
      const entry = customForeignById.get(c.id) ?? {
        id: c.id,
        name: c.name,
        university: c.foreignMeta?.university ?? '国外高校',
        credits: c.credits,
        sem: c.sem,
      };
      return buildCustomAttachment4Syllabus(entry, c.code, c.sem);
    });

  return {
    exportedAt: new Date().toISOString(),
    program: '2025级智能制造工程（新工科大师班）',
    summary: {
      totalMajorCredits: evaluated.totalMajorCredits,
      isExact60: evaluated.isExact60,
      bucketCredits: evaluated.bucketCredits,
      bucketCounts: evaluated.bucketCounts,
      practiceCredits: evaluated.practiceCredits,
      practicePct: evaluated.practicePct,
      strictImOverlapCredits: evaluated.strictImOverlapCredits,
      gradBridgingCredits: evaluated.gradBridgingCredits,
      requiredAttachments: evaluated.requiredAttachments,
      gates: evaluated.gates.map(({ id, label, status, value }) => ({ id, label, status, value })),
    },
    plan,
    courses: evaluated.courses,
    attachment4Syllabi,
  };
}
