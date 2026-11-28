import { describe, expect, it } from 'vitest';
import { AdvisorRepository } from './advisorRepository';
import { resolveForeignSyllabus, scaleModuleHours } from './foreignSyllabus';
import { buildPlanExportJson } from './handoffService';
import { buildDefaultPresetPlan, evaluateAdvisorPlan } from './smartSolver';

const REMOVED_IDS = [
  'FC-ISAAC-SIM2REAL',
  'FC-GAMES201',
  'FC-MIT-2830J',
  'FC-GT-MFG',
];

const EXPECTED_NEW_IDS = [
  'FC-ETH-263-5911',
  'FC-MIT-68200',
  'FC-GT-CS8803-DLM',
  'FC-STAN-CS330',
  'FC-STAN-CS381',
  'FC-STAN-CS326',
  'FC-CMU-16741',
  'FC-STAN-CS227A',
  'FC-UPENN-MEAM5170',
  'FC-UCB-CS287',
  'FC-ETH-151-0563',
  'FC-UPENN-MEAM6200',
  'FC-STAN-CS237A',
  'FC-STAN-CS237B',
  'FC-ETH-151-0662',
  'FC-CMU-16833',
  'FC-CMU-16782',
  'FC-UW-CSE571',
  'FC-UMICH-EECS498',
];

describe('foreign syllabus compliance and Attachment 4 exports', () => {
  it('cleanses removed courses, enforces 3 cr / 48h + Attachment 4 invariants across all 39 courses, and matches preference weights 1:1', () => {
    const pool = AdvisorRepository.getForeignTrackPool();
    const prefs = AdvisorRepository.getUserPreferences();
    expect(pool).toHaveLength(39);

    for (const removedId of REMOVED_IDS) {
      expect(AdvisorRepository.getForeignCourseById(removedId)).toBeUndefined();
      expect(prefs.foreignCourseWeights[removedId]).toBeUndefined();
    }
    for (const newId of EXPECTED_NEW_IDS) {
      expect(AdvisorRepository.getForeignCourseById(newId)).toBeDefined();
    }

    const poolIds = new Set(pool.map((c) => c.id));
    expect(poolIds).toEqual(new Set(Object.keys(prefs.foreignCourseWeights)));

    for (const course of pool) {
      expect(course.credits).toBe(3);
      expect(course.videoHours + course.practiceHours).toBe(48);
      expect(course.shortSummary.length).toBeLessThanOrEqual(55);
      expect(course.summary.length).toBeLessThanOrEqual(150);

      const modHours = course.attachment4.modules.reduce((s, m) => s + m.hours, 0);
      expect(modHours).toBe(48);

      const rubricSum = course.attachment4.gradingRubric.reduce((s, r) => s + r.weightPct, 0);
      expect(rubricSum).toBe(100);

      const syllabus = resolveForeignSyllabus(course);
      expect(syllabus.sourceUrl).toBeTruthy();
      expect(syllabus.hours.source).toBe('official');
      expect(syllabus.assessment.source).toBe('official');
    }
  });

  it('includes every official syllabus fix requested for retained courses', () => {
    const cmu16831 = AdvisorRepository.getForeignCourseById('FC-CMU-16831')!;
    const cmuSyllabus = resolveForeignSyllabus(cmu16831);
    expect(cmu16831.instructor).toBe('Guanya Shi');
    expect(cmuSyllabus.instructor).toEqual({ value: 'Guanya Shi', source: 'official' });
    expect(cmuSyllabus.term).toBe('2026 秋');
    expect(cmuSyllabus.assessment.value).toContain('60%');

    expect(resolveForeignSyllabus(AdvisorRepository.getForeignCourseById('FC-MIT-68210')!).hours.value).toContain('3-0-9');
    expect(resolveForeignSyllabus(AdvisorRepository.getForeignCourseById('FC-MIT-68210')!).assessment.value).toContain('35%');
    expect(resolveForeignSyllabus(AdvisorRepository.getForeignCourseById('FC-ETH-3DVISION')!).assessment.value).toContain('75%');
    expect(resolveForeignSyllabus(AdvisorRepository.getForeignCourseById('FC-STAN-EE364A')!).assessment.value).toContain('Take-home');
    expect(resolveForeignSyllabus(AdvisorRepository.getForeignCourseById('FC-UCB-EECS149')!).hours.value).toContain('3 小时讲授');
    expect(resolveForeignSyllabus(AdvisorRepository.getForeignCourseById('FC-MIT-65940')!).hours.value).toContain('3-0-9');
    expect(resolveForeignSyllabus(AdvisorRepository.getForeignCourseById('FC-NW-MODROB')!).assessment.value).toContain('ME 449');

    const cds110 = AdvisorRepository.getForeignCourseById('FC-CALTECH-CDS110')!;
    expect(cds110.url).toContain('Spring_2024');
    expect(resolveForeignSyllabus(cds110).term).toBe('2024 春');
    expect(resolveForeignSyllabus(cds110).hours.value).toContain('3-0-6');

    const cs225a = AdvisorRepository.getForeignCourseById('FC-STAN-CS225A')!;
    expect(cs225a.credits).toBe(3);
    expect(cs225a.videoHours + cs225a.practiceHours).toBe(48);
  });

  it('exports full Attachment 4 syllabi with strictly conserved module hours across 2 / 2.5 / 3 credits', () => {
    const course = AdvisorRepository.getForeignCourseById('FC-MIT-64210')!;
    const ethLearning = AdvisorRepository.getForeignCourseById('FC-ETH-263-5911')!;
    expect(scaleModuleHours(course.attachment4.modules, 32).reduce((s, m) => s + m.hours, 0)).toBe(32);
    expect(scaleModuleHours(course.attachment4.modules, 40).reduce((s, m) => s + m.hours, 0)).toBe(40);
    expect(scaleModuleHours(course.attachment4.modules, 48).reduce((s, m) => s + m.hours, 0)).toBe(48);

    const plan = buildDefaultPresetPlan();
    plan.foreignCourses = [
      { id: course.id, catalogId: course.id, name: course.name, university: course.university, credits: 2.5, sem: '3-1' },
      { id: ethLearning.id, catalogId: ethLearning.id, name: ethLearning.name, university: ethLearning.university, credits: 2, sem: '3-1' },
      { id: 'custom-1', name: '自定义具身专题', university: 'CMU', credits: 3, sem: '3-2' },
    ];
    const evaluated = evaluateAdvisorPlan(plan);
    const exported = buildPlanExportJson(plan, evaluated);

    expect(exported.attachment4Syllabi).toHaveLength(3);
    const [s1, s2, s3] = exported.attachment4Syllabi;
    expect(s1.basicInfo.totalHours).toBe(40);
    expect(s1.scheduleModules.totalHours).toBe(40);
    expect(s1.scheduleModules.modules.reduce((s, m) => s + m.hours, 0)).toBe(40);
    expect(s1.basicInfo.videoHours + s1.basicInfo.practiceHours).toBe(40);
    expect(s1.gradingPolicy.officialReference).toContain('35%');

    expect(s2.basicInfo.totalHours).toBe(32);
    expect(s2.scheduleModules.modules.reduce((s, m) => s + m.hours, 0)).toBe(32);

    expect(s3.basicInfo.totalHours).toBe(48);
    expect(s3.scheduleModules.modules.reduce((s, m) => s + m.hours, 0)).toBe(48);
  });
});
