import { describe, expect, it, vi } from 'vitest';
import { advisorReducer, hasCompleteSavedPlan, loadInitialState, restoreSavedPlan } from './advisorReducer';
import * as presetBuilder from '../services/solver/presetBuilder';
import { evaluateAdvisorPlan } from '../services/smartSolver';
import { AdvisorRepository } from '../services/advisorRepository';
import { STORAGE_KEY } from './localPersistence';
import type { CuratedSchoolCourse } from '../types/advisor';

describe('advisorReducer', () => {
  it('supports adding school courses as core, freely toggling core crowns on school courses without cap, and vehicle sensing mutual exclusion', () => {
    const cleanBase = {
      ...loadInitialState(),
      plan: {
        ...loadInitialState().plan,
        selectedCoreIds: [],
        schoolCourseCodes: [],
      },
    };

    // Add 1000305420200 directly as core (asCore: true)
    const addedAsCore = advisorReducer(cleanBase, {
      type: 'TOGGLE_SCHOOL_COURSE',
      code: '1000305420200',
      semester: '3-1',
      asCore: true,
    });
    expect(addedAsCore.plan.schoolCourseCodes).toContain('1000305420200');
    expect(addedAsCore.plan.selectedCoreIds).toContain('1000305420200');
    expect(evaluateAdvisorPlan(addedAsCore.plan).courses).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: '1000305420200', bucket: 'core', sem: '3-1' }),
    ]));

    // Removing the school course also removes its core crown
    const removedSchool = advisorReducer(addedAsCore, {
      type: 'TOGGLE_SCHOOL_COURSE',
      code: '1000305420200',
    });
    expect(removedSchool.plan.schoolCourseCodes).not.toContain('1000305420200');
    expect(removedSchool.plan.selectedCoreIds).not.toContain('1000305420200');

    // Add > 10cr of school courses and mark them + fixed 理论力学C all as core without any 10cr cap error
    let multi = removedSchool;
    for (const [code, sem] of [['1000305411250', '3-1'], ['1000305450320', '3-1'], ['1000305450340', '2-3']] as const) {
      multi = advisorReducer(multi, { type: 'TOGGLE_SCHOOL_COURSE', code, semester: sem });
      multi = advisorReducer(multi, { type: 'TOGGLE_CORE', coreId: code });
    }
    multi = advisorReducer(multi, { type: 'TOGGLE_CORE', coreId: '1000326411010' });
    expect(evaluateAdvisorPlan(multi.plan).bucketCredits.core).toBe(15);

    // Toggling core on an unselected code or a foreign course is a no-op (foreign cannot be core)
    const noopUnselected = advisorReducer(multi, { type: 'TOGGLE_CORE', coreId: '1000305411260' });
    expect(noopUnselected.plan.selectedCoreIds).not.toContain('1000305411260');
    const foreignId = cleanBase.plan.foreignCourses[0]?.catalogId ?? cleanBase.plan.foreignCourses[0]?.id ?? 'FC-MIT-64210';
    const noopForeign = advisorReducer(multi, { type: 'TOGGLE_CORE', coreId: foreignId });
    expect(noopForeign.plan.selectedCoreIds).not.toContain(foreignId);

    // 智能车辆环境感知技术 1000305410960 (undergrad) and 2040330079 (grad-bridging) are mutually exclusive
    const withUndergradPerception = advisorReducer(cleanBase, {
      type: 'TOGGLE_SCHOOL_COURSE',
      code: '1000305410960',
      semester: '2-2',
    });
    expect(withUndergradPerception.plan.schoolCourseCodes).toContain('1000305410960');
    const blockedGradPerception = advisorReducer(withUndergradPerception, {
      type: 'TOGGLE_SCHOOL_COURSE',
      code: '2040330079',
      semester: '3-2',
    });
    expect(blockedGradPerception.plan.schoolCourseCodes).not.toContain('2040330079');
    expect(blockedGradPerception.toast.message).toContain('互斥');
  });

  it('refreshes source facts in saved local and cloud selections without moving the courses', () => {
    const initial = loadInitialState();
    const mockCourse: CuratedSchoolCourse = {
      code: '1000301412600', name: '学科核心课、前沿交叉课安全管理与法规', level: '本科', credits: 42,
      lecHrs: 32, zeroLec: false, isEnglish: false, sem: '3-1', isSummerOnly: false,
      colleges: [], countsAsImOverlap: false, isGradBridging: false,
    };
    const legacy = {
      ...initial.plan,
      schoolCourseCodes: [mockCourse.code, '100000011004z'],
      schoolCourseSemesters: { [mockCourse.code]: '3-2' as const },
      customSchoolCourses: {
        [mockCourse.code]: mockCourse,
        '100000011004z': { ...mockCourse, code: '100000011004z', name: '中国传统文化', credits: 2, lecHrs: 0, zeroLec: true },
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ plan: legacy }));
    const cloud = advisorReducer(initial, {
      type: 'HYDRATE_CLOUD', data: { revision: 1, updatedAt: '2026-11-27T00:00:00Z', plan: legacy },
    });
    for (const { plan } of [loadInitialState(), cloud]) {
      expect(plan.schoolCourseCodes).toEqual(legacy.schoolCourseCodes);
      expect(plan.schoolCourseSemesters).toEqual(legacy.schoolCourseSemesters);
      expect(evaluateAdvisorPlan(plan).courses).toEqual(expect.arrayContaining([
        expect.objectContaining({ code: mockCourse.code, name: '安全管理与法规', credits: 2, sem: '3-2' }),
        expect.objectContaining({ code: '100000011004z', fixedLecHrs: null, practiceCredits: 0 }),
      ]));
    }
  });

  it('defaults auto-balance to off and auto-balances only when enabled', () => {
    const initial = loadInitialState();
    expect(initial.settings.autoBalanceSchoolOnPriorityChange).toBe(false);
    expect(evaluateAdvisorPlan(initial.plan).totalMajorCredits).toBe(60);

    // With default auto-balance OFF, toggling thesis 10 -> 13 does not rebalance school courses
    const manual13 = advisorReducer(initial, { type: 'SET_THESIS_CREDITS', credits: 13 });
    expect(manual13.plan.thesisCredits).toBe(13);
    expect(evaluateAdvisorPlan(manual13.plan).totalMajorCredits).toBe(63);

    // Turning auto-balance ON immediately rebalances back to exact 60 cr
    const enabledAuto = advisorReducer(manual13, {
      type: 'UPDATE_SETTINGS',
      patch: { autoBalanceSchoolOnPriorityChange: true },
    });
    expect(enabledAuto.settings.autoBalanceSchoolOnPriorityChange).toBe(true);
    expect(evaluateAdvisorPlan(enabledAuto.plan).isExact60).toBe(true);

    const auto10 = advisorReducer(enabledAuto, { type: 'SET_THESIS_CREDITS', credits: 10 });
    expect(evaluateAdvisorPlan(auto10.plan).isExact60).toBe(true);

    const disabledAgain = advisorReducer(auto10, {
      type: 'UPDATE_SETTINGS',
      patch: { autoBalanceSchoolOnPriorityChange: false },
    });
    const manualBack13 = advisorReducer(disabledAgain, { type: 'SET_THESIS_CREDITS', credits: 13 });
    expect(evaluateAdvisorPlan(manualBack13.plan).totalMajorCredits).toBe(63);
  });

  it('sanitizes fixed/duplicate codes on restore and protects fixed completed 理论力学C from removal', () => {
    const state = loadInitialState();

    const dirtyRestore = {
      ...state.plan,
      selectedCoreIds: ['1000305411250', '1000326411010', 'unknown_code'],
      schoolCourseCodes: ['1000326411010', '1000305410960', '2040330079'],
    };
    const cleaned = advisorReducer(state, {
      type: 'HYDRATE_CLOUD',
      data: {
        revision: 2,
        updatedAt: '2026-11-27T10:00:00Z',
        plan: dirtyRestore,
        preferences: { goals: { policyGoals: { targetImOverlapCredits: 80 } } },
      },
    });
    expect(cleaned.plan.schoolCourseCodes).toEqual(['1000305410960', '1000305411250']);
    expect(cleaned.plan.selectedCoreIds).toEqual(['1000305411250', '1000326411010']);
    expect(cleaned.preferences.goals.policyGoals.targetImOverlapCredits).toBe(90);

    // Fixed completed 理论力学C can toggle crown status, but cannot be removed from school courses
    const toggledFixedCrown = advisorReducer(cleaned, { type: 'TOGGLE_CORE', coreId: '1000326411010' });
    expect(toggledFixedCrown.plan.selectedCoreIds).not.toContain('1000326411010');
    const blockedFixedSchool = advisorReducer(cleaned, {
      type: 'TOGGLE_SCHOOL_COURSE',
      code: '1000326411010',
      semester: '2-2',
    });
    expect(blockedFixedSchool.plan.schoolCourseCodes).not.toContain('1000326411010');
    expect(blockedFixedSchool.toast.severity).toBe('warning');
  });

  it('handles project add/update/remove bounds and foreign course edits', () => {
    const initial = advisorReducer(loadInitialState(), {
      type: 'UPDATE_SETTINGS',
      patch: { autoBalanceSchoolOnPriorityChange: true },
    });
    let state = advisorReducer(initial, { type: 'REMOVE_PROJECT', id: initial.plan.projects[1].id });
    state = advisorReducer(state, { type: 'ADD_PROJECT' });
    expect(state.plan.projects).toHaveLength(2);
    expect(evaluateAdvisorPlan(state.plan).isExact60).toBe(true);

    const secondId = state.plan.projects[1].id;
    state = advisorReducer(state, { type: 'UPDATE_PROJECT', id: secondId, patch: { credits: 2 } });
    expect(evaluateAdvisorPlan(state.plan).isExact60).toBe(true);

    state = advisorReducer(state, { type: 'REMOVE_PROJECT', id: secondId });
    expect(state.plan.projects).toHaveLength(1);
    // Cannot delete the last remaining project
    const afterBlockedRemove = advisorReducer(state, {
      type: 'REMOVE_PROJECT',
      id: state.plan.projects[0].id,
    });
    expect(afterBlockedRemove.plan.projects).toHaveLength(1);

    state = advisorReducer(state, {
      type: 'ADD_FOREIGN',
      entry: { name: 'Custom AI', university: 'Stanford', credits: 3, sem: '3-2' },
    });
    expect(evaluateAdvisorPlan(state.plan).isExact60).toBe(true);

    const addedForeign = state.plan.foreignCourses[state.plan.foreignCourses.length - 1];
    const updatedSem = advisorReducer(state, {
      type: 'UPDATE_FOREIGN',
      id: addedForeign.id,
      patch: { sem: '3-3' },
    });
    const evaluatedAfter = evaluateAdvisorPlan(updatedSem.plan);
    expect(evaluatedAfter.courses.find((c) => c.id === addedForeign.id)?.sem).toBe('3-3');

    const restored = restoreSavedPlan(updatedSem.plan, updatedSem.plan);
    expect(evaluateAdvisorPlan(restored).courses.find((c) => c.id === addedForeign.id)?.sem).toBe('3-3');
  });

  it('hydrates compact cloud snapshots and resets preferences to defaults', () => {
    const initial = loadInitialState();
    const hydrated = advisorReducer(initial, {
      type: 'HYDRATE_CLOUD',
      data: {
        revision: 15,
        updatedAt: '2026-11-27T04:30:00Z',
        plan: { ...initial.plan, thesisCredits: 13 },
        settings: { autoBalanceSchoolOnPriorityChange: true },
        preferences: {
          goals: { foreignSelection: { targetCount: 3 } },
          futureImCourseWeights: { '1000305411250': 55 },
        },
      },
    });
    expect(hydrated.cloud.status).toBe('synced');
    expect(hydrated.cloud.revision).toBe(15);
    expect(hydrated.plan.thesisCredits).toBe(13);
    expect(hydrated.settings.autoBalanceSchoolOnPriorityChange).toBe(true);
    expect(hydrated.preferences.goals.foreignSelection.targetCount).toBe(3);
    expect(hydrated.preferences.futureImCourseWeights['1000305411250'].weight).toBe(55);

    const resetPrefs = advisorReducer(hydrated, { type: 'RESET_PREFERENCES' });
    expect(resetPrefs.preferences.goals.foreignSelection.targetCount).toBe(2);
  });

  it('skips buildDefaultPresetPlan on cold boot and cloud hydration when saved plan is complete', () => {
    const base = loadInitialState();
    expect(hasCompleteSavedPlan(base.plan)).toBe(true);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        plan: base.plan,
        settings: base.settings,
        preferences: {},
        cloudRevision: 9,
      }),
    );

    const solverSpy = vi.spyOn(presetBuilder, 'buildDefaultPresetPlan');
    try {
      const booted = loadInitialState();
      expect(booted.plan.selectedCoreIds).toEqual(base.plan.selectedCoreIds);
      expect(booted.cloud.revision).toBe(9);
      expect(solverSpy).not.toHaveBeenCalled();

      const hydrated = advisorReducer(booted, {
        type: 'HYDRATE_CLOUD',
        data: {
          revision: 10,
          updatedAt: '2026-11-27T08:00:00Z',
          plan: { ...base.plan, thesisCredits: 13 },
          settings: base.settings,
          preferences: {},
        },
      });
      expect(hydrated.plan.thesisCredits).toBe(13);
      expect(solverSpy).not.toHaveBeenCalled();

      // Incomplete legacy payload safely invokes lazy fallback getter
      const fallbackSpy = vi.fn(() => base.plan);
      const partialRestored = restoreSavedPlan({ selectedCoreIds: ['1000305411250'] }, fallbackSpy);
      expect(fallbackSpy).toHaveBeenCalledTimes(1);
      expect(partialRestored.selectedCoreIds).toEqual(['1000305411250']);
      expect(partialRestored.schoolCourseCodes).toContain('1000305411250');
    } finally {
      solverSpy.mockRestore();
    }
  });

  it('migrates retired foreign catalogIds to custom entries on restore, blocks duplicate catalog ADD_FOREIGN, and drops retired foreign preference weights', () => {
    const base = loadInitialState();
    const legacyForeignPlan = {
      ...base.plan,
      foreignCourses: [
        {
          id: 'fc-legacy-isaac',
          catalogId: 'FC-ISAAC-SIM2REAL',
          name: '仿真与实机迁移',
          university: 'NVIDIA / MIT / ETH',
          credits: 3,
          sem: '3-1' as const,
        },
        {
          id: 'fc-mit-64210',
          catalogId: 'FC-MIT-64210',
          name: '旧名称',
          university: 'MIT',
          credits: 3,
          sem: '3-2' as const,
        },
      ],
    };

    const restored = restoreSavedPlan(legacyForeignPlan, base.plan);
    const migratedIsaac = restored.foreignCourses.find((f) => f.id === 'fc-legacy-isaac');
    expect(migratedIsaac).toBeDefined();
    expect(migratedIsaac?.catalogId).toBeUndefined();
    expect(migratedIsaac?.name).toBe('仿真与实机迁移');
    expect(migratedIsaac?.sem).toBe('3-1');

    const retainedMit = restored.foreignCourses.find((f) => f.id === 'fc-mit-64210');
    expect(retainedMit?.catalogId).toBe('FC-MIT-64210');
    expect(retainedMit?.name).toBe('机器人操作');

    // Duplicate catalogId ADD_FOREIGN is ignored
    const stateWithMit = { ...base, plan: restored };
    const dupAdded = advisorReducer(stateWithMit, {
      type: 'ADD_FOREIGN',
      entry: { catalogId: 'FC-MIT-64210', name: '机器人操作', university: 'MIT', credits: 3 },
    });
    expect(dupAdded.plan.foreignCourses.filter((f) => f.catalogId === 'FC-MIT-64210')).toHaveLength(1);

    // Cloud hydration drops retired foreign preference weight keys
    const hydrated = advisorReducer(base, {
      type: 'HYDRATE_CLOUD',
      data: {
        revision: 11,
        updatedAt: '2026-12-06T00:00:00Z',
        plan: legacyForeignPlan,
        preferences: {
          foreignCourseWeights: {
            'FC-ISAAC-SIM2REAL': 95,
            'FC-MIT-64210': 88,
          },
        },
      },
    });
    expect(hydrated.preferences.foreignCourseWeights['FC-ISAAC-SIM2REAL']).toBeUndefined();
    expect(hydrated.preferences.foreignCourseWeights['FC-MIT-64210']).toEqual(
      expect.objectContaining({ weight: 88 }),
    );
  });
});
