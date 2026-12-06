import {
  AdvisorPlanState,
  CuratedSchoolCourse,
  SemesterCode,
  UserPreferences,
} from '../../types/advisor';
import { AdvisorRepository, getSchoolCourseWeight } from '../advisorRepository';
import {
  getCourseOptions,
  getFixedMajorSchoolCodes,
  getFixedNonMajorLoad,
  getSchoolConflictCodes,
  sanitizeUserCoreCodes,
  SCHOOL_MUTUAL_EXCLUSION_GROUPS,
} from './constants';
import { evaluateAdvisorPlan } from './planEvaluator';

function hasMutualExclusionConflict(chosen: Map<string, SemesterCode>): boolean {
  for (const group of SCHOOL_MUTUAL_EXCLUSION_GROUPS) {
    let count = 0;
    for (const code of group) {
      if (chosen.has(code)) {
        count += 1;
        if (count > 1) return true;
      }
    }
  }
  return false;
}

function intrinsicPlacement(
  course: CuratedSchoolCourse,
  prefs: UserPreferences,
): { sem: SemesterCode; score: number } {
  const weight = getSchoolCourseWeight(prefs, course.code);
  const seniorSems = new Set(prefs.goals.seniorYearAvoidance.semesters);
  const summerTargets = prefs.goals.summerFill.targetCredits;
  let bestSem = course.sem;
  let bestScore = -Infinity;

  for (const sem of getCourseOptions(course)) {
    let score = course.credits * weight;
    if (sem in summerTargets) {
      score += course.credits * prefs.goals.summerFill.creditBonus;
    }
    if (seniorSems.has(sem)) {
      score -=
        prefs.goals.seniorYearAvoidance.perCoursePenalty +
        prefs.goals.seniorYearAvoidance.perCreditPenalty * course.credits;
    }
    if (course.countsAsImOverlap) {
      score += course.credits * 15;
    }
    if (score > bestScore) {
      bestScore = score;
      bestSem = sem;
    }
  }
  return { sem: bestSem, score: bestScore };
}

function scoreSelection(
  chosen: Map<string, SemesterCode>,
  byCode: Map<string, CuratedSchoolCourse>,
  baseSemLoad: Record<SemesterCode, number>,
  neededPractice: number,
  neededOverlap: number,
  baseScoreOffset: number,
  prefs: UserPreferences,
): number {
  const semLoad: Record<SemesterCode, number> = { ...baseSemLoad };
  const seniorSems = new Set(prefs.goals.seniorYearAvoidance.semesters);
  const summerTargets = prefs.goals.summerFill.targetCredits;

  let prefScore = baseScoreOffset;
  let addedPractice = 0;
  let addedOverlap = 0;
  let seniorPenalty = 0;

  for (const [code, sem] of chosen.entries()) {
    const c = byCode.get(code);
    if (!c) continue;
    const w = getSchoolCourseWeight(prefs, code);
    prefScore += c.credits * w;
    semLoad[sem] = (semLoad[sem] ?? 0) + c.credits;
    if (c.zeroLec) addedPractice += c.credits;
    if (c.countsAsImOverlap) addedOverlap += c.credits;
    if (seniorSems.has(sem)) {
      seniorPenalty +=
        prefs.goals.seniorYearAvoidance.perCoursePenalty +
        prefs.goals.seniorYearAvoidance.perCreditPenalty * c.credits;
    }
  }

  let summerScore = 0;
  for (const [sem, target] of Object.entries(summerTargets)) {
    const load = semLoad[sem as SemesterCode] ?? 0;
    summerScore += Math.min(load, target) * prefs.goals.summerFill.creditBonus;
  }

  const mainSems = prefs.goals.mainSemesterBalance.semesters;
  const mainLoads = mainSems.map((s) => semLoad[s] ?? 0);
  const mean = mainLoads.length > 0 ? mainLoads.reduce((a, b) => a + b, 0) / mainLoads.length : 0;
  const variance = mainLoads.reduce((sum, x) => sum + (x - mean) ** 2, 0);
  const span = mainLoads.length > 0 ? Math.max(...mainLoads) - Math.min(...mainLoads) : 0;
  const balancePenalty =
    prefs.goals.mainSemesterBalance.variancePenalty * variance +
    prefs.goals.mainSemesterBalance.spanPenalty * span;

  const practicePenalty =
    Math.max(0, neededPractice - addedPractice) * prefs.goals.policyGoals.practiceShortfallPenalty;
  const overlapPenalty =
    Math.max(0, neededOverlap - addedOverlap) * prefs.goals.policyGoals.overlapShortfallPenalty;

  return (
    prefScore +
    summerScore -
    seniorPenalty -
    balancePenalty -
    practicePenalty -
    overlapPenalty
  );
}

/** Deterministic DP + multi-move local search optimizer driven by userPreferences. */
export function solveSchoolSubset(
  candidates: CuratedSchoolCourse[],
  targetCredits: number,
  neededPractice: number,
  neededOverlap: number,
  baseSemLoad: Record<SemesterCode, number>,
  baseScoreOffset: number,
  prefs: UserPreferences,
  fullMultiSwap = true,
): { chosen: Map<string, SemesterCode>; score: number } {
  const targetHalf = Math.round(targetCredits * 2);
  if (targetHalf <= 0) {
    const empty = new Map<string, SemesterCode>();
    return {
      chosen: empty,
      score: scoreSelection(empty, new Map(), baseSemLoad, neededPractice, neededOverlap, baseScoreOffset, prefs),
    };
  }

  const pracHalfNeed = Math.max(0, Math.round(neededPractice * 2));
  const candInfo = candidates.map((course) => ({ course, ...intrinsicPlacement(course, prefs) }));

  // Partition candidates into multiple-choice DP items so mutually exclusive courses pick at most 1
  const dpGroups: (typeof candInfo)[] = [];
  const groupedIndices = new Map<number, typeof candInfo>();
  for (const entry of candInfo) {
    const groupIdx = SCHOOL_MUTUAL_EXCLUSION_GROUPS.findIndex((g) => g.includes(entry.course.code));
    if (groupIdx >= 0) {
      const bucket = groupedIndices.get(groupIdx) ?? [];
      bucket.push(entry);
      groupedIndices.set(groupIdx, bucket);
    } else {
      dpGroups.push([entry]);
    }
  }
  for (const bucket of groupedIndices.values()) {
    dpGroups.push(bucket);
  }

  type PickNode = { entry: (typeof candInfo)[number]; prev: PickNode | null };
  type DpCell = { score: number; node: PickNode | null } | null;
  const dp: DpCell[][] = Array.from({ length: targetHalf + 1 }, () =>
    new Array<DpCell>(pracHalfNeed + 1).fill(null),
  );
  dp[0][0] = { score: 0, node: null };

  for (const group of dpGroups) {
    for (let h = targetHalf; h >= 0; h--) {
      for (let p = pracHalfNeed; p >= 0; p--) {
        for (const entry of group) {
          const wh = Math.round(entry.course.credits * 2);
          if (wh <= 0 || wh > h) continue;
          const prev = dp[h - wh][p];
          if (!prev) continue;
          const ph = entry.course.zeroLec ? wh : 0;
          const nextP = Math.min(pracHalfNeed, p + ph);
          const nextScore = prev.score + entry.score;
          const cur = dp[h][nextP];
          if (!cur || nextScore > cur.score) {
            dp[h][nextP] = { score: nextScore, node: { entry, prev: prev.node } };
          }
        }
      }
    }
  }

  let initialCell: DpCell = null;
  for (let h = targetHalf; h >= 0 && !initialCell; h--) {
    for (let p = pracHalfNeed; p >= 0; p--) {
      if (dp[h][p]) {
        initialCell = dp[h][p];
        break;
      }
    }
  }

  const chosen = new Map<string, SemesterCode>();
  for (let cur = initialCell?.node ?? null; cur !== null; cur = cur.prev) {
    chosen.set(cur.entry.course.code, cur.entry.sem);
  }
  const byCode = new Map(candidates.map((c) => [c.code, c]));

  const evaluate = (map: Map<string, SemesterCode>) =>
    scoreSelection(map, byCode, baseSemLoad, neededPractice, neededOverlap, baseScoreOffset, prefs);

  for (let iter = 0; iter < 40; iter++) {
    const currentScore = evaluate(chosen);
    let bestScore = currentScore;
    let bestNext: Map<string, SemesterCode> | null = null;

    const consider = (candidateMap: Map<string, SemesterCode>) => {
      if (hasMutualExclusionConflict(candidateMap)) return;
      const s = evaluate(candidateMap);
      if (s > bestScore + 1e-6) {
        bestScore = s;
        bestNext = candidateMap;
      }
    };

    for (const [code, currentSem] of chosen.entries()) {
      const c = byCode.get(code)!;
      for (const altSem of getCourseOptions(c)) {
        if (altSem === currentSem) continue;
        const next = new Map(chosen);
        next.set(code, altSem);
        consider(next);
      }
    }

    const unchosen = candidates.filter((c) => !chosen.has(c.code));
    const unchosenByHalfCr = new Map<number, CuratedSchoolCourse[]>();
    for (const u of unchosen) {
      const wh = Math.round(u.credits * 2);
      const list = unchosenByHalfCr.get(wh) ?? [];
      list.push(u);
      unchosenByHalfCr.set(wh, list);
    }

    for (const code of chosen.keys()) {
      const wh = Math.round(byCode.get(code)!.credits * 2);
      for (const b of unchosenByHalfCr.get(wh) ?? []) {
        for (const semB of getCourseOptions(b)) {
          const next = new Map(chosen);
          next.delete(code);
          next.set(b.code, semB);
          consider(next);
        }
      }
    }

    if (fullMultiSwap) {
      for (const code of chosen.keys()) {
        const whOut = Math.round(byCode.get(code)!.credits * 2);
        if (whOut < 4) continue;
        for (const b1 of unchosen) {
          const wh1 = Math.round(b1.credits * 2);
          const wh2 = whOut - wh1;
          if (wh2 <= 0) continue;
          for (const b2 of unchosenByHalfCr.get(wh2) ?? []) {
            if (b2.code <= b1.code) continue;
            for (const s1 of getCourseOptions(b1)) {
              for (const s2 of getCourseOptions(b2)) {
                const next = new Map(chosen);
                next.delete(code);
                next.set(b1.code, s1);
                next.set(b2.code, s2);
                consider(next);
              }
            }
          }
        }
      }

      const chosenList = Array.from(chosen.keys());
      for (let i = 0; i < chosenList.length; i++) {
        for (let j = i + 1; j < chosenList.length; j++) {
          const c1 = chosenList[i];
          const c2 = chosenList[j];
          const whOut = Math.round((byCode.get(c1)!.credits + byCode.get(c2)!.credits) * 2);
          for (const b of unchosenByHalfCr.get(whOut) ?? []) {
            for (const sb of getCourseOptions(b)) {
              const next = new Map(chosen);
              next.delete(c1);
              next.delete(c2);
              next.set(b.code, sb);
              consider(next);
            }
          }
        }
      }
    }

    if (!bestNext) break;
    chosen.clear();
    for (const [k, v] of (bestNext as Map<string, SemesterCode>).entries()) {
      chosen.set(k, v);
    }
  }

  return { chosen, score: evaluate(chosen) };
}

function buildPlannedSemesterLoad(
  courses: ReadonlyArray<{
    bucket?: string;
    sem: SemesterCode;
    credits: number;
    fixedCompleted?: boolean;
  }>,
  includeFixedNonMajor: boolean,
): Record<SemesterCode, number> {
  const load = getFixedNonMajorLoad(includeFixedNonMajor);
  for (const course of courses) {
    // Project training credits intentionally stay outside mainSemesterBalance
    if (course.bucket !== 'project' && course.sem !== '跨学期' && !course.fixedCompleted) {
      load[course.sem] = Number(((load[course.sem] ?? 0) + course.credits).toFixed(2));
    }
  }
  return load;
}

function buildOverriddenSemesters(
  chosen: Map<string, SemesterCode>,
  poolByCode: Map<string, CuratedSchoolCourse>,
  existing?: Record<string, SemesterCode>,
): Record<string, SemesterCode> | undefined {
  const next: Record<string, SemesterCode> = { ...(existing ?? {}) };
  for (const [code, sem] of chosen.entries()) {
    if (existing || poolByCode.get(code)?.sem !== sem) {
      next[code] = sem;
    }
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

/** Fill the remaining credits using the preference model while retaining existing selections. */
export function autoBalanceSchoolPlan(
  plan: AdvisorPlanState,
  prefs: UserPreferences = AdvisorRepository.getUserPreferences(),
): {
  schoolCourseCodes: string[];
  schoolCourseSemesters?: Record<string, SemesterCode>;
} {
  const evaluated = evaluateAdvisorPlan(plan);
  if (evaluated.creditDelta >= 0) {
    return {
      schoolCourseCodes: plan.schoolCourseCodes,
      schoolCourseSemesters: plan.schoolCourseSemesters,
    };
  }

  const occupied = new Set(getFixedMajorSchoolCodes());
  for (const code of plan.schoolCourseCodes) occupied.add(code);
  for (const conflictCode of getSchoolConflictCodes(plan.schoolCourseCodes)) {
    occupied.add(conflictCode);
  }

  const schoolPool = AdvisorRepository.getCuratedSchoolPool();
  const schoolPoolByCode = new Map(schoolPool.map((c) => [c.code, c]));
  const candidates = schoolPool.filter((c) => !occupied.has(c.code));
  const baseSemLoad = buildPlannedSemesterLoad(
    evaluated.courses,
    prefs.goals.mainSemesterBalance.includeFixedNonMajor,
  );

  const neededPractice = Math.max(0, prefs.goals.policyGoals.minPracticeCredits - evaluated.practiceCredits);
  const neededOverlap = Math.max(
    0,
    prefs.goals.policyGoals.targetImOverlapCredits - evaluated.strictImOverlapCredits,
  );
  const { chosen } = solveSchoolSubset(
    candidates,
    -evaluated.creditDelta,
    neededPractice,
    neededOverlap,
    baseSemLoad,
    0,
    prefs,
  );

  return {
    schoolCourseCodes: [...plan.schoolCourseCodes, ...Array.from(chosen.keys())],
    schoolCourseSemesters: buildOverriddenSemesters(chosen, schoolPoolByCode, plan.schoolCourseSemesters),
  };
}

/**
 * Priority-tier auto-rebalancer: keeps thesis, core, projects, and foreign courses fixed
 * while re-solving school courses from preferences to hit exact 60.0 cr.
 */
export function rebalanceSchoolCoursesForPlan(
  plan: AdvisorPlanState,
  prefs: UserPreferences = AdvisorRepository.getUserPreferences(),
): {
  plan: AdvisorPlanState;
  adjusted: boolean;
  overflow: boolean;
} {
  const priorityOnlyPlan: AdvisorPlanState = {
    ...plan,
    activePresetId: null,
    selectedCoreIds: sanitizeUserCoreCodes(plan.selectedCoreIds, []),
    schoolCourseCodes: [],
    schoolCourseSemesters: undefined,
    customSchoolCourses: undefined,
  };
  const priorityEval = evaluateAdvisorPlan(priorityOnlyPlan);
  const remainingSchoolCr = Number(
    (prefs.goals.targetMajorCredits - priorityEval.totalMajorCredits).toFixed(2),
  );
  if (remainingSchoolCr < 0) {
    return {
      plan: priorityOnlyPlan,
      adjusted: true,
      overflow: true,
    };
  }
  if (remainingSchoolCr === 0) {
    return {
      plan: priorityOnlyPlan,
      adjusted: true,
      overflow: false,
    };
  }

  const occupied = new Set(getFixedMajorSchoolCodes());
  const schoolPool = AdvisorRepository.getCuratedSchoolPool();
  const schoolPoolByCode = new Map(schoolPool.map((c) => [c.code, c]));
  const candidates = schoolPool.filter((c) => !occupied.has(c.code));

  const baseSemLoad = buildPlannedSemesterLoad(
    priorityEval.courses,
    prefs.goals.mainSemesterBalance.includeFixedNonMajor,
  );

  const neededPractice = Math.max(
    0,
    prefs.goals.policyGoals.minPracticeCredits - priorityEval.practiceCredits,
  );
  const neededOverlap = Math.max(
    0,
    prefs.goals.policyGoals.targetImOverlapCredits - priorityEval.strictImOverlapCredits,
  );

  const { chosen } = solveSchoolSubset(
    candidates,
    remainingSchoolCr,
    neededPractice,
    neededOverlap,
    baseSemLoad,
    0,
    prefs,
  );

  const nextSchoolCodes = Array.from(chosen.keys());
  return {
    plan: {
      ...plan,
      activePresetId: null,
      selectedCoreIds: sanitizeUserCoreCodes(plan.selectedCoreIds, nextSchoolCodes),
      schoolCourseCodes: nextSchoolCodes,
      schoolCourseSemesters: buildOverriddenSemesters(chosen, schoolPoolByCode),
      customSchoolCourses: undefined,
    },
    adjusted: true,
    overflow: false,
  };
}
