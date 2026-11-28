import { describe, expect, it, vi } from 'vitest';
import { advisorReducer, hasCompleteSavedPlan, loadInitialState, restoreSavedPlan } from './advisorReducer';
import * as presetBuilder from '../services/solver/presetBuilder';
import { evaluateAdvisorPlan } from '../services/smartSolver';
import { AdvisorRepository } from '../services/advisorRepository';
import { STORAGE_KEY } from './localPersistence';
import type { CuratedSchoolCourse } from '../types/advisor';

describe('advisorReducer', () => {
  it('resolves authoritative (未) core courses, merges ctrl+sens, blocks core codes in school courses, and enforces vehicle sensing mutual exclusion', () => {
    const initial = loadInitialState();
    let state = initial;
    if (!state.plan.selectedCoreIds.includes('im_core_dig')) {
      state = advisorReducer(state, { type: 'TOGGLE_CORE', coreId: 'im_core_dig' });
    }
    const evaluatedDig = evaluateAdvisorPlan(state.plan);
    expect(evaluatedDig.courses).toEqual(expect.arrayContaining([
      expect.objectContaining({
        code: '1000305450340',
        name: '数字化设计及实践（未）',
        bucket: 'core',
        credits: 4,
        sem: '2-3',
        practiceCredits: 0,
      }),
    ]));

    // Core-managed codes (both original and (未)) are blocked from personalized school courses
    const blocked = advisorReducer(state, { type: 'TOGGLE_SCHOOL_COURSE', code: '1000305450340', semester: '2-3' });
    expect(blocked.plan.schoolCourseCodes).not.toContain('1000305450340');
    expect(blocked.toast.severity).toBe('warning');

    // Toggling 智能控制系统 also toggles 智能检测技术 and evaluates to a single 4cr 智能测控系统(未)
    const withoutCtrl = state.plan.selectedCoreIds.includes('im_core_ctrl')
      ? advisorReducer(state, { type: 'TOGGLE_CORE', coreId: 'im_core_ctrl' })
      : state;
    expect(withoutCtrl.plan.selectedCoreIds).not.toContain('im_core_ctrl');
    expect(withoutCtrl.plan.selectedCoreIds).not.toContain('im_core_sens');

    const withCtrl = advisorReducer(withoutCtrl, { type: 'TOGGLE_CORE', coreId: 'im_core_ctrl' });
    expect(withCtrl.plan.selectedCoreIds).toContain('im_core_ctrl');
    expect(withCtrl.plan.selectedCoreIds).toContain('im_core_sens');
    const mergedCourses = evaluateAdvisorPlan(withCtrl.plan).courses.filter((c) => c.code === '1000305411250');
    expect(mergedCourses).toHaveLength(1);
    expect(mergedCourses[0]).toMatchObject({ name: '智能测控系统(未)', credits: 4, fixedLecHrs: 64, sem: '3-1' });

    // 智能车辆环境感知技术 1000305410960 (undergrad) and 2040330079 (grad-bridging) are mutually exclusive
    const withUndergradPerception = advisorReducer(state, {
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

  it('enforces CORE_CREDIT_CAP (10 cr) and cleans legacy core/duplicate codes on restore', () => {
    let state = loadInitialState();
    const ctrlCore = AdvisorRepository.getImCoreCourses().find((c) => c.id === 'im_core_ctrl')!;

    state = {
      ...state,
      plan: {
        ...state.plan,
        selectedCoreIds: [],
      },
    };
    state = advisorReducer(state, { type: 'TOGGLE_CORE', coreId: 'im_core_ctrl' });
    expect(state.plan.selectedCoreIds).toEqual(expect.arrayContaining(['im_core_ctrl', 'im_core_sens']));

    for (const coreId of ['im_core_dig', 'im_core_mfg', 'im_core_om', 'im_core_eq']) {
      state = advisorReducer(state, { type: 'TOGGLE_CORE', coreId });
    }
    expect(evaluateAdvisorPlan(state.plan).bucketCredits.core).toBeLessThanOrEqual(10);

    const dirtyLegacy = {
      ...state.plan,
      selectedCoreIds: ['im_core_ctrl'], // partial merged pair + legacy core/fixed code in schoolCourseCodes
      schoolCourseCodes: [ctrlCore.regularCode, '1000305450340', '1000326411010', '1000305410960', '2040330079'],
    };
    const cleaned = advisorReducer(state, {
      type: 'HYDRATE_CLOUD',
      data: {
        revision: 2,
        updatedAt: '2026-11-27T10:00:00Z',
        plan: dirtyLegacy,
        preferences: { goals: { policyGoals: { targetImOverlapCredits: 80 } } },
      },
    });
    expect(cleaned.plan.selectedCoreIds).toEqual(['im_core_ctrl', 'im_core_sens']);
    expect(cleaned.plan.schoolCourseCodes).toEqual(['1000305410960']);
    expect(cleaned.preferences.goals.policyGoals.targetImOverlapCredits).toBe(90);

    // Fixed completed course 理论力学C (1000326411010) cannot be toggled/added/removed
    const blockedFixed = advisorReducer(cleaned, {
      type: 'TOGGLE_SCHOOL_COURSE',
      code: '1000326411010',
      semester: '2-2',
    });
    expect(blockedFixed.plan.schoolCourseCodes).not.toContain('1000326411010');
    expect(blockedFixed.toast.severity).toBe('warning');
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
          coreCourseWeights: { im_core_ctrl: 55 },
        },
      },
    });
    expect(hydrated.cloud.status).toBe('synced');
    expect(hydrated.cloud.revision).toBe(15);
    expect(hydrated.plan.thesisCredits).toBe(13);
    expect(hydrated.settings.autoBalanceSchoolOnPriorityChange).toBe(true);
    expect(hydrated.preferences.goals.foreignSelection.targetCount).toBe(3);
    expect(hydrated.preferences.coreCourseWeights.im_core_ctrl.weight).toBe(55);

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
      const partialRestored = restoreSavedPlan({ selectedCoreIds: ['im_core_ctrl'] }, fallbackSpy);
      expect(fallbackSpy).toHaveBeenCalledTimes(1);
      expect(partialRestored.selectedCoreIds).toEqual(['im_core_ctrl', 'im_core_sens']);
    } finally {
      solverSpy.mockRestore();
    }
  });
});
