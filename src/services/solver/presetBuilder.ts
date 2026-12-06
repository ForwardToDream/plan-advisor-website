import {
  AdvisorPlanState,
  ForeignTrackCourse,
  SemesterCode,
  UserPreferences,
} from '../../types/advisor';
import { defaultProjectSemester } from '../../data/attachment3Presets';
import { AdvisorRepository, getForeignCourseWeight } from '../advisorRepository';
import {
  defaultProjectTitle,
  FIXED_MAJOR_SCHOOL_CREDITS,
  FIXED_MAJOR_SCHOOL_OVERLAP_CREDITS,
  FIXED_MAJOR_SCHOOL_PRACTICE_CREDITS,
  getFixedNonMajorLoad,
  isFixedMajorSchoolCourseCode,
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

/** Build the single built-in preset automatically by solving the active preferences. */
export function buildDefaultPresetPlan(
  prefs: UserPreferences = AdvisorRepository.getUserPreferences(),
): AdvisorPlanState {
  const cached = defaultPresetCache.get(prefs);
  if (cached) return clonePlan(cached);

  const schoolPool = AdvisorRepository.getCuratedSchoolPool().filter(
    (c) => !isFixedMajorSchoolCourseCode(c.code),
  );
  const foreignPool = AdvisorRepository.getForeignTrackPool();
  const brief = AdvisorRepository.getStudentBrief();

  const projects = prefs.goals.projects.map((p, idx) => ({
    id: `proj-${idx + 1}`,
    title: p.title || defaultProjectTitle(idx + 1),
    credits: p.credits,
    sem: defaultProjectSemester(idx),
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

  type PolishParams = {
    remainingSchoolCr: number;
    neededPractice: number;
    neededOverlap: number;
    baseSemLoad: Record<SemesterCode, number>;
    baseOffset: number;
  };
  let bestScore = -Infinity;
  let bestForeignCombo: ForeignTrackCourse[] = foreignCombos[0] ?? [];
  let bestChosen = new Map<string, SemesterCode>();
  let bestPolishParams: PolishParams | null = null;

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

    const remainingSchoolCr = Number(
      (
        prefs.goals.targetMajorCredits -
        FIXED_MAJOR_SCHOOL_CREDITS -
        projectCredits -
        foreignCredits -
        thesisCredits
      ).toFixed(2),
    );
    if (remainingSchoolCr < 0) continue;

    const baseSemLoad = getFixedNonMajorLoad(prefs.goals.mainSemesterBalance.includeFixedNonMajor);
    for (const f of foreignCombo) {
      baseSemLoad[f.recommendedSem] = (baseSemLoad[f.recommendedSem] ?? 0) + f.credits;
    }

    const neededPractice = Math.max(
      0,
      prefs.goals.policyGoals.minPracticeCredits -
        (brief.basePracticeCredits +
          FIXED_MAJOR_SCHOOL_PRACTICE_CREDITS +
          projectCredits +
          thesisCredits),
    );
    const neededOverlap = Math.max(
      0,
      prefs.goals.policyGoals.targetImOverlapCredits -
        (brief.baseStrictImOverlapCredits +
          FIXED_MAJOR_SCHOOL_OVERLAP_CREDITS +
          thesisCredits),
    );

    const { chosen, score } = solveSchoolSubset(
      schoolPool,
      remainingSchoolCr,
      neededPractice,
      neededOverlap,
      baseSemLoad,
      foreignScore,
      prefs,
      false,
    );
    if (score > bestScore) {
      bestScore = score;
      bestForeignCombo = foreignCombo;
      bestChosen = chosen;
      bestPolishParams = {
        remainingSchoolCr,
        neededPractice,
        neededOverlap,
        baseSemLoad,
        baseOffset: foreignScore,
      };
    }
  }

  if (bestPolishParams) {
    bestChosen = solveSchoolSubset(
      schoolPool,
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
    selectedCoreIds: [],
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
