import { describe, expect, it } from 'vitest';
import { AdvisorRepository } from './advisorRepository';
import { resolveForeignSyllabus } from './foreignSyllabus';
import { buildPlanExportJson } from './handoffService';
import { buildDefaultPresetPlan, evaluateAdvisorPlan } from './smartSolver';

describe('foreign syllabus sources', () => {
  it('uses official fields and marks each local fallback individually', () => {
    const course = AdvisorRepository.getForeignCourseById('FC-CMU-16831')!;
    const syllabus = resolveForeignSyllabus(course);
    expect(syllabus.term).toBe('2026 秋');
    expect(syllabus.instructor).toEqual({ value: 'Guanya Shi', source: 'official' });
    expect(syllabus.assessment).toEqual({ value: course.assessmentNote, source: 'localDraft' });
    expect(resolveForeignSyllabus(AdvisorRepository.getForeignCourseById('FC-ISAAC-SIM2REAL')!).hours.source).toBe('localDraft');
  });

  it('exports the same official assessment while preserving local credit', () => {
    const course = AdvisorRepository.getForeignCourseById('FC-MIT-64210')!;
    const plan = buildDefaultPresetPlan();
    plan.foreignCourses = [{ id: course.id, catalogId: course.id, name: course.name, university: course.university, credits: 2.5 }];
    const evaluated = evaluateAdvisorPlan(plan);
    const entry = buildPlanExportJson(plan, evaluated).courses.find(({ code }) => code === course.id)!;
    expect(entry.credits).toBe(2.5);
    expect(entry.foreignMeta?.syllabus).toEqual(resolveForeignSyllabus(course));
    expect(entry.foreignMeta?.assessmentNote).toContain('35%');
  });
});
