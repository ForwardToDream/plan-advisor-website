import {
  AdvisorPlanState,
  CourseBucket,
  EvaluatedPlan,
  GateCheck,
  SemesterCode,
  SolvedCourse,
} from '../../types/advisor';
import { AdvisorRepository } from '../advisorRepository';
import { resolveForeignSyllabus } from '../foreignSyllabus';
import {
  CORE_CREDIT_CAP,
  defaultProjectTitle,
  FIXED_MAJOR_SCHOOL_COURSES,
  getAllCoreManagedCodes,
  getConflictingSchoolCode,
  getFixedMajorSchoolCodes,
  IM_OVERLAP_RANKING_MIN_CREDITS,
  isCreditDisplayPass,
  PERSONALIZED_CREDIT_CAP,
  PRACTICE_MIN_CREDITS,
  resolveSelectedCoreCourses,
} from './constants';

/** Calculate credits, policy checks, and the full solved course list in the plan. */
export function evaluateAdvisorPlan(plan: AdvisorPlanState): EvaluatedPlan {
  const schoolPool = AdvisorRepository.getCuratedSchoolPool();
  const foreignPool = AdvisorRepository.getForeignTrackPool();
  const brief = AdvisorRepository.getStudentBrief();

  const schoolByCode = new Map(schoolPool.map((s) => [s.code, s]));
  const foreignById = new Map(foreignPool.map((f) => [f.id, f]));
  const coreManagedCodes = getAllCoreManagedCodes();
  const fixedSchoolCodes = getFixedMajorSchoolCodes();
  const courses: SolvedCourse[] = [];

  for (const group of resolveSelectedCoreCourses(plan.selectedCoreIds)) {
    const legacyNames = group.members.map((m) => m.name).join(' + ');
    courses.push({
      id: `core-${group.code}`,
      bucket: 'core',
      code: group.code,
      name: group.name,
      credits: group.credits,
      sem: group.sem,
      attr: '本科必修',
      fixedLecHrs: group.lecHrs,
      practiceCredits: group.zeroLec ? group.credits : 0,
      countsAsImOverlap: true,
      note:
        group.members.length > 1
          ? `控+测二合一（原：${legacyNames}）`
          : `对应原核心课：${legacyNames}`,
    });
  }

  plan.projects.forEach((p, idx) => {
    courses.push({
      id: p.id,
      bucket: 'project',
      code: plan.projects.length === 1 ? 'PROJECT-FUTURE' : `PROJECT-FUTURE-${idx + 1}`,
      name: p.title || defaultProjectTitle(idx + 1),
      credits: p.credits,
      sem: '跨学期',
      attr: '本科必修',
      fixedLecHrs: 0,
      practiceCredits: p.credits,
      countsAsImOverlap: false,
      projectMeta: {
        period: idx === 0 ? '2027年2月 — 2028年6月' : '2028年2月 — 2029年1月',
        noPaperRequired: true,
      },
      note: `附件3：${p.credits}学分 = ${p.credits * 24}学时`,
    });
  });

  const foreignSems: SemesterCode[] = ['2-2', '3-1', '3-2', '4-1', '3-1', '3-2'];
  plan.foreignCourses.forEach((f, idx) => {
    const cat = f.catalogId ? foreignById.get(f.catalogId) : undefined;
    const syllabus = cat ? resolveForeignSyllabus(cat) : undefined;
    courses.push({
      id: f.id,
      bucket: 'foreign_new',
      code: f.catalogId || `FC-CUSTOM-${idx + 1}`,
      name: f.name || `国外新建课 #${idx + 1}`,
      credits: f.credits,
      sem: f.sem ?? cat?.recommendedSem ?? foreignSems[idx % foreignSems.length],
      attr: '本科必修',
      fixedLecHrs: 0,
      practiceCredits: 0,
      countsAsImOverlap: false,
      foreignMeta: {
        university: f.university || cat?.university || '国外高校',
        originalTitle: cat?.originalTitle || f.name,
        url: cat?.url || '',
        videoHours: cat?.videoHours ?? Math.round(f.credits * 10),
        practiceHours: cat?.practiceHours ?? Math.round(f.credits * 6),
        hoursSource: 'localDraft',
        assessmentNote: syllabus?.assessment.value || '按附件4教学大纲规范考核',
        syllabus,
      },
      note: `${f.university || '国外高校'} · ${f.credits}cr`,
    });
  });

  for (const fixed of FIXED_MAJOR_SCHOOL_COURSES) {
    const college = AdvisorRepository.getSchoolCourseCollege(fixed.code, fixed.colleges);
    courses.push({
      id: `fixed-sc-${fixed.code}`,
      bucket: 'school_focus',
      code: fixed.code,
      name: fixed.name,
      credits: fixed.credits,
      sem: fixed.sem,
      attr: fixed.attr,
      fixedLecHrs: fixed.lecHrs,
      practiceCredits: fixed.practiceCredits,
      countsAsImOverlap: fixed.countsAsImOverlap,
      fixedCompleted: true,
      note: [college?.name, fixed.termLabel, `讲授${fixed.lecHrs}h`, '固定计入'].filter(Boolean).join(' · '),
    });
  }

  let englishSchoolCount = 0;
  let gradBridgingCredits = 0;
  const acceptedSchoolCodes: string[] = [];
  for (const code of plan.schoolCourseCodes) {
    if (coreManagedCodes.has(code) || fixedSchoolCodes.has(code)) continue;
    if (getConflictingSchoolCode(code, acceptedSchoolCodes)) continue;
    const sc = schoolByCode.get(code) ?? plan.customSchoolCourses?.[code];
    if (!sc) continue;
    acceptedSchoolCodes.push(code);
    const effectiveSem = plan.schoolCourseSemesters?.[code] ?? sc.sem;
    const college = AdvisorRepository.getSchoolCourseCollege(code, sc.colleges);
    const hoursNote = sc.zeroLec ? '实验实践' : sc.lecHrs === null ? undefined : `讲授${sc.lecHrs}h`;
    if (sc.isEnglish) englishSchoolCount += 1;
    if (sc.isGradBridging) gradBridgingCredits = Number((gradBridgingCredits + sc.credits).toFixed(2));
    courses.push({
      id: `sc-${sc.code}`,
      bucket: 'school_focus',
      code: sc.code,
      name: sc.name,
      credits: sc.credits,
      sem: effectiveSem,
      attr: sc.courseAttr || '本科选修',
      fixedLecHrs: sc.lecHrs,
      practiceCredits: sc.zeroLec ? sc.credits : 0,
      countsAsImOverlap: sc.countsAsImOverlap,
      isGradBridging: sc.isGradBridging,
      note: [college?.name, hoursNote].filter(Boolean).join(' · ') || undefined,
    });
  }

  courses.push({
    id: 'thesis-main',
    bucket: 'thesis',
    code: '1000305470010',
    name: '毕业设计（论文）',
    credits: plan.thesisCredits,
    sem: '4-2',
    attr: '本科必修',
    fixedLecHrs: 0,
    practiceCredits: plan.thesisCredits,
    countsAsImOverlap: true,
    note: plan.thesisCredits === 10 ? '智能制造标准（10学分）' : '大师班原表试算（13学分）',
  });

  const bucketCredits: Record<CourseBucket, number> = {
    core: 0,
    school_focus: 0,
    foreign_new: 0,
    project: 0,
    thesis: 0,
  };
  const bucketCounts: Record<CourseBucket, number> = {
    core: 0,
    school_focus: 0,
    foreign_new: 0,
    project: 0,
    thesis: 0,
  };

  let majorPracticeCr = 0;
  let overlapAdded = 0;

  for (const c of courses) {
    bucketCredits[c.bucket] = Number((bucketCredits[c.bucket] + c.credits).toFixed(2));
    bucketCounts[c.bucket] += 1;
    majorPracticeCr += c.practiceCredits;
    if (c.countsAsImOverlap) overlapAdded += c.credits;
  }

  const totalMajorCredits = Number(courses.reduce((s, c) => s + c.credits, 0).toFixed(2));
  const creditDelta = Number((totalMajorCredits - 60.0).toFixed(2));
  const isExact60 = Math.abs(creditDelta) < 0.01;
  const personalizedCredits = Number(
    (bucketCredits.school_focus + bucketCredits.foreign_new + bucketCredits.project).toFixed(2),
  );
  const practiceCredits = Number((brief.basePracticeCredits + majorPracticeCr).toFixed(1));
  const practicePct = Number(((practiceCredits / 150.0) * 100).toFixed(1));
  const strictImOverlapCredits = Number((brief.baseStrictImOverlapCredits + overlapAdded).toFixed(1));
  const englishCourseCount = englishSchoolCount;

  const requiredAttachments = ['附件1（培养方案）'];
  if (plan.projects.length > 0) requiredAttachments.push(`附件3（项目制×${plan.projects.length}）`);
  if (plan.foreignCourses.length > 0) requiredAttachments.push(`附件4（国外课×${plan.foreignCourses.length}）`);

  const gates: GateCheck[] = [
    {
      id: 'exact-60',
      label: '总学分',
      status: isCreditDisplayPass(totalMajorCredits) ? 'pass' : 'error',
      value: `${totalMajorCredits} / 60`,
      tooltip: '专业模块需凑满 60 学分',
    },
    {
      id: 'core-cap',
      label: '核心课',
      status: bucketCredits.core <= CORE_CREDIT_CAP ? 'pass' : 'error',
      value: `${bucketCredits.core} / 10`,
      tooltip: '专业核心课 ≤ 10 学分',
    },
    {
      id: 'personal-cap',
      label: '个性化',
      status: personalizedCredits <= PERSONALIZED_CREDIT_CAP ? 'pass' : 'error',
      value: `${personalizedCredits} / 50`,
      tooltip: '校内 + 国外 + 项目 ≤ 50 学分',
    },
    {
      id: 'practice-25',
      label: '实践',
      status: practiceCredits >= PRACTICE_MIN_CREDITS ? 'pass' : 'error',
      value: `${practicePct}% · ${practiceCredits}cr`,
      tooltip: '严格实践 ≥ 37.5 学分（25%）',
    },
    {
      id: 'mech-overlap',
      label: '智造重合',
      status: strictImOverlapCredits >= IM_OVERLAP_RANKING_MIN_CREDITS ? 'pass' : 'warn',
      value: `${strictImOverlapCredits} cr`,
      tooltip:
        strictImOverlapCredits >= IM_OVERLAP_RANKING_MIN_CREDITS
          ? `≥ ${IM_OVERLAP_RANKING_MIN_CREDITS} 学分，可参与专业排名`
          : `不可申请专业排名（需 ≥ ${IM_OVERLAP_RANKING_MIN_CREDITS} 学分）`,
    },
    {
      id: 'english-foreign',
      label: '英 / 外',
      status: bucketCounts.foreign_new > 4 ? 'warn' : 'pass',
      value: `${englishCourseCount} / ${bucketCounts.foreign_new}`,
      tooltip: '校内全英文课 / 国外新建课',
    },
  ];

  return {
    courses,
    totalMajorCredits,
    isExact60,
    creditDelta,
    bucketCredits,
    bucketCounts,
    personalizedCredits,
    practiceCredits,
    practicePct,
    strictImOverlapCredits,
    englishCourseCount,
    gradBridgingCredits,
    gates,
    requiredAttachments,
  };
}
