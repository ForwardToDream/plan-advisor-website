import { AdvisorPlanState, EvaluatedPlan } from '../types/advisor';

/** Build clean, complete JSON payload recording the entire configured curriculum plan. */
export function buildPlanExportJson(plan: AdvisorPlanState, evaluated: EvaluatedPlan) {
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
  };
}
