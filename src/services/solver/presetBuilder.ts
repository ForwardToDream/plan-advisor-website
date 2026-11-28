import {
  AdvisorPlanState,
  ForeignTrackCourse,
  SemesterCode,
  UserPreferences,
} from '../../types/advisor';
import { AdvisorRepository, getForeignCourseWeight } from '../advisorRepository';
import {
  type AuthoritativeCoreGroup,
  defaultProjectTitle,
  FIXED_MAJOR_SCHOOL_CREDITS,
  FIXED_MAJOR_SCHOOL_OVERLAP_CREDITS,
  FIXED_MAJOR_SCHOOL_PRACTICE_CREDITS,
  getAllCoreManagedCodes,
  getAuthoritativeCoreGroups,
  getFixedMajorSchoolCodes,
  getFixedNonMajorLoad,
  normalizeSelectedCoreIds,
} from './constants';
import { solveSchoolSubset } from './schoolOptimizer';

const defaultPresetCache = new WeakMap<UserPreferences, AdvisorPlanState>();

function clonePlan(plan: AdvisorPlanState): AdvisorPlanState {
  return {
    ...plan,
    selectedCoreIds: [...plan.selectedCoreIds],
    projects: plan.projects.map((p) => ({ ...p })),
    foreignCourses: plan.foreignCourses.map((f) => ({ ...f })),
    schoolCourseCodes: [...plan.schoolCourseCodes],
    schoolCourseSemesters: plan.schoolCourseSemesters ? { ...plan.schoolCourseSemesters } : undefined,
    customSchoolCourses: plan.customSchoolCourses ? { ...plan.customSchoolCourses } : undefined,
  };
}

function generateTopForeignCombinations(
  pool: ForeignTrackCourse[],
  targetCount: number,
  maxCombos: number,
  prefs: UserPreferences,
): ForeignTrackCourse[][] {
  if (targetCount <= 0) return [[]];
  const topCandidates = [...pool]
    .sort((a, b) => getForeignCourseWeight(prefs, b.id) - getForeignCourseWeight(prefs, a.id))
    .slice(0, Math.min(pool.length, Math.max(8, targetCount + 4)));

  const k = Math.min(targetCount, topCandidates.length);
  const seniorSems = new Set(prefs.goals.seniorYearAvoidance.semesters);
  const combos: { items: ForeignTrackCourse[]; score: number }[] = [];
  const current: ForeignTrackCourse[] = [];

  const dfs = (start: number) => {
    if (current.length === k) {
      let score = 0;
      for (const f of current) {
        score += f.credits * getForeignCourseWeight(prefs, f.id);
        if (seniorSems.has(f.recommendedSem)) {
          score -=
            prefs.goals.seniorYearAvoidance.perCoursePenalty +
            prefs.goals.seniorYearAvoidance.perCreditPenalty * f.credits;
        }
      }
      combos.push({ items: [...current], score });
      return;
    }
    for (let i = start; i <= topCandidates.length - (k - current.length); i++) {
      current.push(topCandidates[i]);
      dfs(i + 1);
      current.pop();
    }
  };

  dfs(0);
  combos.sort((a, b) => b.score - a.score);
  return combos.slice(0, maxCombos).map((c) => c.items);
}

function getCoreGroupWeight(group: AuthoritativeCoreGroup, prefs: UserPreferences): number {
  let weightedSum = 0;
  let weightCredits = 0;
  for (const member of group.members) {
    const w = prefs.coreCourseWeights[member.id]?.weight ?? 0;
    weightedSum += member.regularCredits * w;
    weightCredits += member.regularCredits;
  }
  return weightCredits > 0 ? weightedSum / weightCredits : 0;
}

/** Build the single built-in preset automatically by solving the active preferences. */
export function buildDefaultPresetPlan(
  prefs: UserPreferences = AdvisorRepository.getUserPreferences(),
): AdvisorPlanState {
  const cached = defaultPresetCache.get(prefs);
  if (cached) return clonePlan(cached);

  const coreGroups = getAuthoritativeCoreGroups();
  const coreManagedCodes = getAllCoreManagedCodes();
  const fixedSchoolCodes = getFixedMajorSchoolCodes();
  const schoolPool = AdvisorRepository.getCuratedSchoolPool().filter(
    (c) => !coreManagedCodes.has(c.code) && !fixedSchoolCodes.has(c.code),
  );
  const foreignPool = AdvisorRepository.getForeignTrackPool();
  const brief = AdvisorRepository.getStudentBrief();

  const projects = prefs.goals.projects.map((p, idx) => ({
    id: `proj-${idx + 1}`,
    title: p.title || defaultProjectTitle(idx + 1),
    credits: p.credits,
  }));
  const projectCredits = projects.reduce((sum, p) => sum + p.credits, 0);

  const foreignCombos = generateTopForeignCombinations(
    foreignPool,
    prefs.goals.foreignSelection.targetCount,
    6,
    prefs,
  );
  const seniorSems = new Set(prefs.goals.seniorYearAvoidance.semesters);

  const thesisCredits = prefs.goals.thesisCredits;
  const eligibleCoreGroups = coreGroups
    .map((group) => ({ group, weight: getCoreGroupWeight(group, prefs) }))
    .filter(({ weight }) => weight >= prefs.goals.coreSelection.minWeightToConsider)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5);

  type PolishParams = {
    candidates: ReturnType<typeof AdvisorRepository.getCuratedSchoolPool>;
    remainingSchoolCr: number;
    neededPractice: number;
    neededOverlap: number;
    baseSemLoad: Record<SemesterCode, number>;
    baseOffset: number;
  };
  let bestScore = -Infinity;
  let bestCoreIds: string[] = [];
  let bestForeignCombo: ForeignTrackCourse[] = foreignCombos[0] ?? [];
  let bestChosen = new Map<string, SemesterCode>();
  let bestPolishParams: PolishParams | null = null;

  const subsetCount = 1 << eligibleCoreGroups.length;
  for (const allowEmptyMask of subsetCount > 1 ? [false, true] : [true]) {
    if (allowEmptyMask && bestPolishParams !== null) break;
    for (const foreignCombo of foreignCombos) {
      const foreignCredits = foreignCombo.reduce((sum, f) => sum + f.credits, 0);
      let foreignScore = 0;
      for (const f of foreignCombo) {
        foreignScore += f.credits * getForeignCourseWeight(prefs, f.id);
        if (seniorSems.has(f.recommendedSem)) {
          foreignScore -=
            prefs.goals.seniorYearAvoidance.perCoursePenalty +
            prefs.goals.seniorYearAvoidance.perCreditPenalty * f.credits;
        }
      }

      for (let mask = 0; mask < subsetCount; mask++) {
        if (!allowEmptyMask && mask === 0) continue;
        if (allowEmptyMask && mask !== 0) continue;
        const selectedGroups: { group: AuthoritativeCoreGroup; weight: number }[] = [];
        for (let bit = 0; bit < eligibleCoreGroups.length; bit++) {
          if (mask & (1 << bit)) selectedGroups.push(eligibleCoreGroups[bit]);
        }
        const coreCredits = Number(
          selectedGroups.reduce((sum, entry) => sum + entry.group.credits, 0).toFixed(2),
        );
        if (coreCredits > prefs.goals.coreSelection.maxCredits) continue;

        const coreIds = normalizeSelectedCoreIds(
          selectedGroups.flatMap((entry) => entry.group.members.map((m) => m.id)),
        );
        const remainingSchoolCr = Number(
          (
            prefs.goals.targetMajorCredits -
            FIXED_MAJOR_SCHOOL_CREDITS -
            coreCredits -
            projectCredits -
            foreignCredits -
            thesisCredits
          ).toFixed(2),
        );
        if (remainingSchoolCr < 0) continue;

        const baseSemLoad = getFixedNonMajorLoad(prefs.goals.mainSemesterBalance.includeFixedNonMajor);
        let corePracticeCr = 0;
        let coreScore = 0;
        for (const { group, weight } of selectedGroups) {
          baseSemLoad[group.sem] = (baseSemLoad[group.sem] ?? 0) + group.credits;
          if (group.zeroLec) corePracticeCr += group.credits;
          coreScore += group.credits * weight;
        }
        for (const f of foreignCombo) {
          baseSemLoad[f.recommendedSem] = (baseSemLoad[f.recommendedSem] ?? 0) + f.credits;
        }

        const neededPractice = Math.max(
          0,
          prefs.goals.policyGoals.minPracticeCredits -
            (brief.basePracticeCredits +
              FIXED_MAJOR_SCHOOL_PRACTICE_CREDITS +
              projectCredits +
              thesisCredits +
              corePracticeCr),
        );
        const neededOverlap = Math.max(
          0,
          prefs.goals.policyGoals.targetImOverlapCredits -
            (brief.baseStrictImOverlapCredits +
              FIXED_MAJOR_SCHOOL_OVERLAP_CREDITS +
              coreCredits +
              thesisCredits),
        );

        const { chosen, score } = solveSchoolSubset(
          schoolPool,
          remainingSchoolCr,
          neededPractice,
          neededOverlap,
          baseSemLoad,
          coreScore + foreignScore,
          prefs,
          false,
        );
        if (score > bestScore) {
          bestScore = score;
          bestCoreIds = coreIds;
          bestForeignCombo = foreignCombo;
          bestChosen = chosen;
          bestPolishParams = {
            candidates: schoolPool,
            remainingSchoolCr,
            neededPractice,
            neededOverlap,
            baseSemLoad,
            baseOffset: coreScore + foreignScore,
          };
        }
      }
    }
  }

  if (bestPolishParams) {
    bestChosen = solveSchoolSubset(
      bestPolishParams.candidates,
      bestPolishParams.remainingSchoolCr,
      bestPolishParams.neededPractice,
      bestPolishParams.neededOverlap,
      bestPolishParams.baseSemLoad,
      bestPolishParams.baseOffset,
      prefs,
      true,
    ).chosen;
  }

  const schoolPoolByCode = new Map(schoolPool.map((c) => [c.code, c]));
  const schoolCourseCodes = Array.from(bestChosen.keys());
  const schoolCourseSemesters: Record<string, SemesterCode> = {};
  for (const [code, sem] of bestChosen.entries()) {
    if (schoolPoolByCode.get(code)?.sem !== sem) {
      schoolCourseSemesters[code] = sem;
    }
  }

  const solved: AdvisorPlanState = {
    activePresetId: 'preference_auto',
    selectedCoreIds: bestCoreIds,
    preferPracticeCore: false,
    projects,
    foreignCourses: bestForeignCombo.map((course) => ({
      id: course.id,
      catalogId: course.id,
      name: course.name,
      university: course.university,
      credits: course.credits,
    })),
    schoolCourseCodes,
    ...(Object.keys(schoolCourseSemesters).length > 0 ? { schoolCourseSemesters } : {}),
    thesisCredits,
  };
  defaultPresetCache.set(prefs, solved);
  return clonePlan(solved);
}
