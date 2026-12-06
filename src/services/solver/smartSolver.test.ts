import { describe, expect, it, vi } from 'vitest';
import { AdvisorRepository } from '../advisorRepository';
import {
  autoBalanceSchoolPlan,
  buildDefaultPresetPlan,
  evaluateAdvisorPlan,
  FIXED_MAJOR_SCHOOL_CREDITS,
  IM_OVERLAP_RANKING_MIN_CREDITS,
  rebalanceSchoolCoursesForPlan,
} from '../smartSolver';
import type { AdvisorPlanState, UserPreferences } from '../../types/advisor';

function clonePrefs(base: UserPreferences): UserPreferences {
  return JSON.parse(JSON.stringify(base)) as UserPreferences;
}

describe('smartSolver', () => {
  it('solves default preference preset to exact 60 credits with policy gates passing', () => {
    const brief = AdvisorRepository.getStudentBrief();
    expect(brief.basePracticeCredits).toBe(7.0);
    expect(brief.baseStrictImOverlapCredits).toBe(78.0);

    const prefs = AdvisorRepository.getUserPreferences();
    expect(prefs.goals.policyGoals.targetImOverlapCredits).toBe(IM_OVERLAP_RANKING_MIN_CREDITS);

    const plan = buildDefaultPresetPlan(prefs);
    expect(plan.schoolCourseCodes).not.toContain('1000326411010');

    const evaluated = evaluateAdvisorPlan(plan);
    expect(evaluated.isExact60).toBe(true);
    expect(evaluated.totalMajorCredits).toBe(60);
    expect(evaluated.bucketCounts.foreign_new).toBe(prefs.goals.foreignSelection.targetCount);
    expect(evaluated.gates.map((g) => g.id)).toEqual([
      'exact-60',
      'practice-25',
      'mech-overlap',
      'english-foreign',
    ]);
    expect(evaluated.practiceCredits).toBeGreaterThanOrEqual(37.5);
    expect(evaluated.strictImOverlapCredits).toBeGreaterThanOrEqual(IM_OVERLAP_RANKING_MIN_CREDITS);

    // 理论力学C (3cr) defaults to school_focus unless marked as core by user, leaving 57cr for balancing
    const fixedMechanics = evaluated.courses.find((c) => c.code === '1000326411010');
    expect(fixedMechanics).toMatchObject({
      bucket: 'school_focus',
      name: '理论力学C',
      credits: FIXED_MAJOR_SCHOOL_CREDITS,
      sem: '1-1~2-1',
      practiceCredits: 0,
      countsAsImOverlap: true,
      fixedCompleted: true,
    });
    const balancedCredits = Number(
      evaluated.courses
        .filter((c) => !c.fixedCompleted)
        .reduce((sum, c) => sum + c.credits, 0)
        .toFixed(2),
    );
    expect(balancedCredits).toBe(57);

    const overlapGate = evaluated.gates.find((g) => g.id === 'mech-overlap');
    expect(overlapGate?.status).toBe('pass');
    expect(overlapGate?.tooltip).toContain('90');
    expect(overlapGate?.tooltip).toContain('专业排名');
  });

  it('warns on mech-overlap gate when strict IM overlap is below 90 credits', () => {
    const realBrief = AdvisorRepository.getStudentBrief();
    const spy = vi.spyOn(AdvisorRepository, 'getStudentBrief').mockReturnValue({
      ...realBrief,
      baseStrictImOverlapCredits: 60.0,
    });
    try {
      const plan: AdvisorPlanState = {
        activePresetId: null,
        selectedCoreIds: [],
        preferPracticeCore: false,
        projects: [{ id: 'p1', title: '专项课题1', credits: 6 }],
        foreignCourses: [],
        schoolCourseCodes: [],
        thesisCredits: 10,
      };
      const evaluated = evaluateAdvisorPlan(plan);
      // 60.0 (mocked base) + 3.0 (理论力学C) + 10.0 (thesis) = 73.0 < 90
      expect(evaluated.strictImOverlapCredits).toBe(73.0);
      const overlapGate = evaluated.gates.find((g) => g.id === 'mech-overlap');
      expect(overlapGate?.status).toBe('warn');
      expect(overlapGate?.tooltip).toContain('不可申请专业排名');
    } finally {
      spy.mockRestore();
    }
  });

  it('displays 60.0 and 60.5 without error while keeping isExact60 exact and flagging >= 61 or < 60', () => {
    const makePlan = (foreignCredits: number[]): AdvisorPlanState => ({
      activePresetId: null,
      selectedCoreIds: [],
      preferPracticeCore: false,
      projects: [
        { id: 'p1', title: '专项课题1', credits: 6 },
        { id: 'p2', title: '专项课题2', credits: 6 },
        { id: 'p3', title: '专项课题3', credits: 6 },
        { id: 'p4', title: '专项课题4', credits: 6 },
        { id: 'p5', title: '专项课题5', credits: 6 },
        { id: 'p6', title: '专项课题6', credits: 6 },
        { id: 'p7', title: '专项课题7', credits: 4 },
      ], // 40cr + 10cr thesis + 3cr fixed 理论力学C = 53cr base
      foreignCourses: foreignCredits.map((credits, idx) => ({
        id: `f-${idx + 1}`,
        name: `Course ${idx + 1}`,
        university: 'MIT',
        credits,
      })),
      schoolCourseCodes: [],
      thesisCredits: 10,
    });

    const under = evaluateAdvisorPlan(makePlan([2.5, 2, 2])); // 59.5
    expect(under.totalMajorCredits).toBe(59.5);
    expect(under.isExact60).toBe(false);
    expect(under.gates.find((g) => g.id === 'exact-60')?.status).toBe('error');

    const exact = evaluateAdvisorPlan(makePlan([3, 2, 2])); // 60.0
    expect(exact.totalMajorCredits).toBe(60);
    expect(exact.isExact60).toBe(true);
    expect(exact.gates.find((g) => g.id === 'exact-60')?.status).toBe('pass');

    const halfOver = evaluateAdvisorPlan(makePlan([3, 2.5, 2])); // 60.5
    expect(halfOver.totalMajorCredits).toBe(60.5);
    expect(halfOver.isExact60).toBe(false);
    expect(halfOver.gates.find((g) => g.id === 'exact-60')?.status).toBe('pass');

    const oneOver = evaluateAdvisorPlan(makePlan([3, 3, 2])); // 61.0
    expect(oneOver.totalMajorCredits).toBe(61);
    expect(oneOver.isExact60).toBe(false);
    expect(oneOver.gates.find((g) => g.id === 'exact-60')?.status).toBe('error');
  });

  it('respects edited project counts (1-5), foreignSelection.targetCount (0-6), and weights', () => {
    const base = AdvisorRepository.getUserPreferences();
    for (const targetCount of [0, 1, 3, 5, 6]) {
      const custom = clonePrefs(base);
      custom.goals.foreignSelection.targetCount = targetCount;
      const plan = buildDefaultPresetPlan(custom);
      const evaluated = evaluateAdvisorPlan(plan);
      expect(evaluated.bucketCounts.foreign_new).toBe(targetCount);
      expect(evaluated.isExact60).toBe(true);
    }

    for (const projCount of [1, 3, 5]) {
      const custom = clonePrefs(base);
      custom.goals.projects = Array.from({ length: projCount }, (_, idx) => ({
        title: `专项课题${idx + 1}`,
        credits: 6,
      }));
      const plan = buildDefaultPresetPlan(custom);
      const evaluated = evaluateAdvisorPlan(plan);
      expect(evaluated.bucketCounts.project).toBe(projCount);
      expect(evaluated.isExact60).toBe(true);
    }

    const boosted = clonePrefs(base);
    boosted.goals.foreignSelection.targetCount = 1;
    boosted.foreignCourseWeights['FC-ETH-AMR'] = {
      name: '自主移动机器人',
      category: '机器人与控制',
      weight: 1000,
    };
    const boostedPlan = buildDefaultPresetPlan(boosted);
    expect(boostedPlan.foreignCourses.map((f) => f.catalogId)).toEqual(['FC-ETH-AMR']);
  });

  it('rebalanceSchoolCoursesForPlan adjusts school courses when thesis changes 10 -> 13 cr', () => {
    const prefs = AdvisorRepository.getUserPreferences();
    const basePlan = buildDefaultPresetPlan(prefs);
    const updated: AdvisorPlanState = { ...basePlan, thesisCredits: 13 };
    const { plan: balanced, overflow } = rebalanceSchoolCoursesForPlan(updated, prefs);

    expect(overflow).toBe(false);
    const evaluated = evaluateAdvisorPlan(balanced);
    expect(evaluated.bucketCredits.thesis).toBe(13);
    expect(evaluated.isExact60).toBe(true);
  });

  it('reports overflow when fixed priority modules exceed 60 credits', () => {
    const prefs = AdvisorRepository.getUserPreferences();
    const basePlan = buildDefaultPresetPlan(prefs);
    const overloaded: AdvisorPlanState = {
      ...basePlan,
      thesisCredits: 13,
      selectedCoreIds: [],
      projects: [
        { id: 'p1', title: '1', credits: 6 },
        { id: 'p2', title: '2', credits: 6 },
        { id: 'p3', title: '3', credits: 6 },
        { id: 'p4', title: '4', credits: 6 },
      ], // 24 + 24 + 13 + 3 fixed = 64 > 60
      foreignCourses: [
        { id: 'f1', name: 'A', university: 'MIT', credits: 3 },
        { id: 'f2', name: 'B', university: 'CMU', credits: 3 },
        { id: 'f3', name: 'C', university: 'ETH', credits: 3 },
        { id: 'f4', name: 'D', university: 'Stanford', credits: 3 },
        { id: 'f5', name: 'E', university: 'Berkeley', credits: 3 },
        { id: 'f6', name: 'F', university: 'TUM', credits: 3 },
        { id: 'f7', name: 'G', university: 'NVIDIA', credits: 3 },
        { id: 'f8', name: 'H', university: 'NYU', credits: 3 },
      ],
    };
    const res = rebalanceSchoolCoursesForPlan(overloaded, prefs);
    expect(res.overflow).toBe(true);
    expect(res.plan.schoolCourseCodes).toEqual([]);
  });

  it('autoBalanceSchoolPlan preserves manually selected school courses while filling gap', () => {
    const prefs = AdvisorRepository.getUserPreferences();
    const basePlan = buildDefaultPresetPlan(prefs);
    const underPlan: AdvisorPlanState = {
      ...basePlan,
      schoolCourseCodes: basePlan.schoolCourseCodes.slice(0, 2),
    };
    const gapRes = autoBalanceSchoolPlan(underPlan, prefs);
    expect(gapRes.schoolCourseCodes.slice(0, 2)).toEqual(underPlan.schoolCourseCodes);
    const evaluated = evaluateAdvisorPlan({
      ...underPlan,
      schoolCourseCodes: gapRes.schoolCourseCodes,
      schoolCourseSemesters: gapRes.schoolCourseSemesters,
    });
    expect(evaluated.totalMajorCredits).toBe(60);
  });

  it('rebalanceSchoolCoursesForPlan preserves custom foreign course semester in plan evaluation and load balance', () => {
    const prefs = AdvisorRepository.getUserPreferences();
    const basePlan = buildDefaultPresetPlan(prefs);
    const updated: AdvisorPlanState = {
      ...basePlan,
      foreignCourses: basePlan.foreignCourses.map((f, idx) =>
        idx === 0 ? { ...f, sem: '3-3' } : f,
      ),
    };
    const { plan: balanced, overflow } = rebalanceSchoolCoursesForPlan(updated, prefs);
    expect(overflow).toBe(false);
    const evaluated = evaluateAdvisorPlan(balanced);
    expect(evaluated.isExact60).toBe(true);
    expect(evaluated.courses.find((c) => c.id === updated.foreignCourses[0].id)?.sem).toBe('3-3');
  });

  it('allows user-designated core crowns > 10cr without caps and keeps vehicle perception mutual exclusion', () => {
    const base = AdvisorRepository.getUserPreferences();
    const defaultPlan = buildDefaultPresetPlan(base);
    expect(evaluateAdvisorPlan(defaultPlan).isExact60).toBe(true);

    // Mark fixed 理论力学C (3cr) + first few selected school courses (>10cr total) as core without error
    const bigSchoolCourses = ['1000305411250', '1000305450320', '1000305450340']; // 4 + 4 + 4 = 12cr
    const crownPlan: AdvisorPlanState = {
      ...defaultPlan,
      selectedCoreIds: ['1000326411010', ...bigSchoolCourses],
      schoolCourseCodes: Array.from(new Set([...defaultPlan.schoolCourseCodes, ...bigSchoolCourses])),
    };
    const evaluatedCrown = evaluateAdvisorPlan(crownPlan);
    expect(evaluatedCrown.bucketCredits.core).toBe(15);
    expect(evaluatedCrown.gates.some((g) => g.id === 'core-cap' || g.id === 'personal-cap')).toBe(false);

    // Even if both 1000305410960 and 2040330079 are strongly boosted, solver never selects both
    const boosted = clonePrefs(base);
    boosted.futureImCourseWeights['1000305410960'] = { name: '智能车辆环境感知技术', weight: 500 };
    boosted.futureImCourseWeights['2040330079'] = { name: '智能车辆环境感知技术', weight: 495 };
    const rebalanced = rebalanceSchoolCoursesForPlan(defaultPlan, boosted).plan;
    const pickedPerception = rebalanced.schoolCourseCodes.filter(
      (c) => c === '1000305410960' || c === '2040330079',
    );
    expect(pickedPerception.length).toBeLessThanOrEqual(1);
  });

  it('assigns non-summer semesters to projects while excluding them from semester load balancing', () => {
    const prefs = AdvisorRepository.getUserPreferences();
    const basePlan = buildDefaultPresetPlan(prefs);
    expect(evaluateAdvisorPlan(basePlan).courses.filter((c) => c.bucket === 'project').map((c) => c.sem)).toEqual([
      '3-1',
      '3-2',
    ]);

    const variantA = rebalanceSchoolCoursesForPlan(
      {
        ...basePlan,
        projects: basePlan.projects.map((p, i) => ({ ...p, sem: i === 0 ? '2-2' : '3-2' })),
      },
      prefs,
    ).plan;
    const variantB = rebalanceSchoolCoursesForPlan(
      {
        ...basePlan,
        projects: basePlan.projects.map((p, i) => ({ ...p, sem: i === 0 ? '4-1' : '3-1' })),
      },
      prefs,
    ).plan;
    expect(variantA.schoolCourseCodes).toEqual(variantB.schoolCourseCodes);
    expect(variantA.schoolCourseSemesters).toEqual(variantB.schoolCourseSemesters);
  });
});
