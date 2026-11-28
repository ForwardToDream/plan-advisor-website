import { AdvisorRepository } from '../advisorRepository';
import type { PreferenceCourseWeight, UserPreferences } from '../../types/advisor';

export interface CompactPreferences {
  goals?: Partial<{
    targetMajorCredits: number;
    thesisCredits: 10 | 13;
    projects: { title: string; credits: number }[];
    coreSelection: Partial<UserPreferences['goals']['coreSelection']>;
    foreignSelection: Partial<UserPreferences['goals']['foreignSelection']>;
    seniorYearAvoidance: Partial<UserPreferences['goals']['seniorYearAvoidance']>;
    summerFill: {
      creditBonus?: number;
      targetCredits?: Record<string, number>;
    };
    mainSemesterBalance: Partial<UserPreferences['goals']['mainSemesterBalance']>;
    policyGoals: Partial<UserPreferences['goals']['policyGoals']>;
  }>;
  nonGeneralDefaultWeight?: number;
  coreCourseWeights?: Record<string, number | Partial<PreferenceCourseWeight>>;
  foreignCourseWeights?: Record<string, number | Partial<PreferenceCourseWeight>>;
  futureImCourseWeights?: Record<string, number | Partial<PreferenceCourseWeight>>;
}

function diffScalarFields<T extends object>(current: T, defaults: T): Partial<T> | undefined {
  const diff: Partial<T> = {};
  let hasDiff = false;
  for (const key of Object.keys(defaults) as (keyof T)[]) {
    const curVal = current[key];
    const defVal = defaults[key];
    if (
      Array.isArray(curVal) ||
      Array.isArray(defVal) ||
      (typeof curVal === 'object' && curVal !== null)
    ) {
      if (JSON.stringify(curVal) !== JSON.stringify(defVal)) {
        diff[key] = curVal;
        hasDiff = true;
      }
    } else if (curVal !== defVal) {
      diff[key] = curVal;
      hasDiff = true;
    }
  }
  return hasDiff ? diff : undefined;
}

function compactWeightMap(
  current: Record<string, number | PreferenceCourseWeight>,
  defaults: Record<string, number | PreferenceCourseWeight>,
): Record<string, number> | undefined {
  const diff: Record<string, number> = {};
  let count = 0;
  for (const [id, curEntry] of Object.entries(current)) {
    const curW = typeof curEntry === 'number' ? curEntry : curEntry?.weight;
    if (typeof curW !== 'number') continue;
    const defEntry = defaults[id];
    const defW = typeof defEntry === 'number' ? defEntry : defEntry?.weight;
    if (curW !== defW) {
      diff[id] = curW;
      count += 1;
    }
  }
  return count > 0 ? diff : undefined;
}

/** Serialize only non-default preference overrides to keep payloads tiny (<1 KB typical). */
export function compactPreferencesForSync(prefs: UserPreferences): CompactPreferences {
  const defaults = AdvisorRepository.getUserPreferences();
  const out: CompactPreferences = {};
  const goalsDiff: NonNullable<CompactPreferences['goals']> = {};

  if (prefs.goals.targetMajorCredits !== defaults.goals.targetMajorCredits) {
    goalsDiff.targetMajorCredits = prefs.goals.targetMajorCredits;
  }
  if (prefs.goals.thesisCredits !== defaults.goals.thesisCredits) {
    goalsDiff.thesisCredits = prefs.goals.thesisCredits;
  }
  if (JSON.stringify(prefs.goals.projects) !== JSON.stringify(defaults.goals.projects)) {
    goalsDiff.projects = prefs.goals.projects;
  }

  const coreDiff = diffScalarFields(prefs.goals.coreSelection, defaults.goals.coreSelection);
  if (coreDiff) goalsDiff.coreSelection = coreDiff;

  const foreignDiff = diffScalarFields(prefs.goals.foreignSelection, defaults.goals.foreignSelection);
  if (foreignDiff) goalsDiff.foreignSelection = foreignDiff;

  const seniorDiff = diffScalarFields(prefs.goals.seniorYearAvoidance, defaults.goals.seniorYearAvoidance);
  if (seniorDiff) goalsDiff.seniorYearAvoidance = seniorDiff;

  const summerBonusDiff = prefs.goals.summerFill.creditBonus !== defaults.goals.summerFill.creditBonus;
  const summerTargetsDiff =
    JSON.stringify(prefs.goals.summerFill.targetCredits) !== JSON.stringify(defaults.goals.summerFill.targetCredits);
  if (summerBonusDiff || summerTargetsDiff) {
    goalsDiff.summerFill = {
      ...(summerBonusDiff ? { creditBonus: prefs.goals.summerFill.creditBonus } : {}),
      ...(summerTargetsDiff ? { targetCredits: prefs.goals.summerFill.targetCredits } : {}),
    };
  }

  const balanceDiff = diffScalarFields(prefs.goals.mainSemesterBalance, defaults.goals.mainSemesterBalance);
  if (balanceDiff) goalsDiff.mainSemesterBalance = balanceDiff;

  const policyDiff = diffScalarFields(prefs.goals.policyGoals, defaults.goals.policyGoals);
  if (policyDiff) goalsDiff.policyGoals = policyDiff;

  if (Object.keys(goalsDiff).length > 0) {
    out.goals = goalsDiff;
  }

  if (prefs.nonGeneralDefaultWeight !== defaults.nonGeneralDefaultWeight) {
    out.nonGeneralDefaultWeight = prefs.nonGeneralDefaultWeight;
  }

  const coreWeights = compactWeightMap(prefs.coreCourseWeights, defaults.coreCourseWeights);
  if (coreWeights) out.coreCourseWeights = coreWeights;

  const foreignWeights = compactWeightMap(prefs.foreignCourseWeights, defaults.foreignCourseWeights);
  if (foreignWeights) out.foreignCourseWeights = foreignWeights;

  const futureImWeights = compactWeightMap(prefs.futureImCourseWeights, defaults.futureImCourseWeights);
  if (futureImWeights) out.futureImCourseWeights = futureImWeights;

  return out;
}

function mergeWeightDict(
  defaultsMap: Record<string, PreferenceCourseWeight>,
  savedMap?: Record<string, number | Partial<PreferenceCourseWeight>>,
): Record<string, PreferenceCourseWeight> {
  const result: Record<string, PreferenceCourseWeight> = { ...defaultsMap };
  if (!savedMap || typeof savedMap !== 'object') return result;
  for (const [key, rawVal] of Object.entries(savedMap)) {
    const weight = typeof rawVal === 'number' ? rawVal : rawVal?.weight;
    if (typeof weight !== 'number') continue;
    const base = defaultsMap[key];
    result[key] = base
      ? { ...base, ...(typeof rawVal === 'object' ? rawVal : {}), weight }
      : {
          name: (typeof rawVal === 'object' && rawVal?.name) || key,
          ...(typeof rawVal === 'object' ? rawVal : {}),
          weight,
        };
  }
  return result;
}

function mergeForeignWeightDict(
  defaultsMap: Record<string, number | PreferenceCourseWeight>,
  savedMap?: Record<string, number | Partial<PreferenceCourseWeight>>,
): Record<string, number | PreferenceCourseWeight> {
  const result: Record<string, number | PreferenceCourseWeight> = { ...defaultsMap };
  if (!savedMap || typeof savedMap !== 'object') return result;
  for (const [key, rawVal] of Object.entries(savedMap)) {
    const weight = typeof rawVal === 'number' ? rawVal : rawVal?.weight;
    if (typeof weight !== 'number') continue;
    const base = defaultsMap[key];
    if (typeof base === 'object' && base !== null) {
      result[key] = { ...base, ...(typeof rawVal === 'object' ? rawVal : {}), weight };
    } else if (typeof rawVal === 'object' && rawVal !== null && rawVal.name) {
      result[key] = { name: rawVal.name, ...rawVal, weight };
    } else {
      result[key] = weight;
    }
  }
  return result;
}

export function mergePreferencesWithDefaults(
  saved?: CompactPreferences | Partial<UserPreferences> | null,
): UserPreferences {
  const defaults = AdvisorRepository.getUserPreferences();
  if (!saved || typeof saved !== 'object') {
    return defaults;
  }
  const fullProfile = 'profile' in saved ? saved.profile : undefined;

  return {
    profile: {
      ...defaults.profile,
      ...(fullProfile ?? {}),
    },
    goals: {
      ...defaults.goals,
      ...(saved.goals ?? {}),
      projects:
        Array.isArray(saved.goals?.projects) && saved.goals.projects.length > 0
          ? saved.goals.projects
          : defaults.goals.projects,
      coreSelection: {
        ...defaults.goals.coreSelection,
        ...(saved.goals?.coreSelection ?? {}),
      },
      foreignSelection: {
        ...defaults.goals.foreignSelection,
        ...(saved.goals?.foreignSelection ?? {}),
      },
      seniorYearAvoidance: {
        ...defaults.goals.seniorYearAvoidance,
        ...(saved.goals?.seniorYearAvoidance ?? {}),
      },
      summerFill: {
        ...defaults.goals.summerFill,
        ...(saved.goals?.summerFill ?? {}),
        targetCredits: {
          ...defaults.goals.summerFill.targetCredits,
          ...(saved.goals?.summerFill?.targetCredits ?? {}),
        },
      },
      mainSemesterBalance: {
        ...defaults.goals.mainSemesterBalance,
        ...(saved.goals?.mainSemesterBalance ?? {}),
      },
      policyGoals: {
        ...defaults.goals.policyGoals,
        ...(saved.goals?.policyGoals ?? {}),
        ...(saved.goals?.policyGoals?.targetImOverlapCredits === 80
          ? { targetImOverlapCredits: defaults.goals.policyGoals.targetImOverlapCredits }
          : {}),
      },
    },
    nonGeneralDefaultWeight:
      typeof saved.nonGeneralDefaultWeight === 'number'
        ? saved.nonGeneralDefaultWeight
        : defaults.nonGeneralDefaultWeight,
    coreCourseWeights: mergeWeightDict(defaults.coreCourseWeights, saved.coreCourseWeights),
    foreignCourseWeights: mergeForeignWeightDict(defaults.foreignCourseWeights, saved.foreignCourseWeights),
    futureImCourseWeights: mergeWeightDict(defaults.futureImCourseWeights, saved.futureImCourseWeights),
  };
}
