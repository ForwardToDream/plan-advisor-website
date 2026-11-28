import { SEMESTER_LABELS } from '../types/advisor';
import type {
  Attachment4Module,
  ExportedAttachment4Syllabus,
  ForeignEntry,
  ForeignTrackCourse,
  ResolvedForeignSyllabus,
  SemesterCode,
  SyllabusField,
} from '../types/advisor';

export const DEFAULT_ATTACHMENT4_REQUIREMENTS = [
  '学生需按时完成国外公开课程在线视频学习、编程与理论作业及仿真实验任务。',
  '校内指导教师提供全程学习进度跟踪、学术答疑、代码复现指导与考核监督。',
  '确保学习过程文档与实验成果可核验，完整达成课程教学目标并归档教学大纲材料。',
];

function chooseField<T extends string | string[]>(official: T | undefined, local: T): SyllabusField<T> {
  return official?.length
    ? { value: official, source: 'official' }
    : { value: local, source: 'localDraft' };
}

export function resolveForeignSyllabus(course: ForeignTrackCourse): ResolvedForeignSyllabus {
  const official = course.officialSyllabus;
  return {
    sourceUrl: official?.sourceUrl,
    term: official?.term,
    references: official?.references,
    instructor: chooseField(official?.instructor, course.instructor),
    summary: chooseField(official?.summary, course.summary),
    topics: chooseField(official?.topics, course.topics),
    hours: chooseField(official?.hours, `视频 ${course.videoHours}h · 实践 ${course.practiceHours}h`),
    assessment: chooseField(official?.assessment, course.assessmentNote),
  };
}

/** Proportionally scale Attachment 4 module hours so the integer sum equals targetHours exactly. */
export function scaleModuleHours(
  modules: Attachment4Module[],
  targetHours: number,
): Attachment4Module[] {
  const baseTotal = modules.reduce((sum, m) => sum + m.hours, 0);
  if (modules.length === 0 || baseTotal <= 0) return [];
  if (baseTotal === targetHours) return modules.map((m) => ({ ...m }));

  const scaled = modules.map((m, idx) => {
    const exact = (m.hours / baseTotal) * targetHours;
    const floorVal = Math.max(1, Math.floor(exact));
    return {
      idx,
      mod: m,
      hours: floorVal,
      remainder: exact - floorVal,
    };
  });

  let diff = targetHours - scaled.reduce((sum, item) => sum + item.hours, 0);
  if (diff > 0) {
    const order = [...scaled].sort((a, b) => b.remainder - a.remainder);
    let cursor = 0;
    while (diff > 0) {
      order[cursor % order.length].hours += 1;
      diff -= 1;
      cursor += 1;
    }
  } else if (diff < 0) {
    const order = [...scaled].sort((a, b) => a.remainder - b.remainder);
    while (diff < 0) {
      const candidate = order.find((item) => item.hours > 1);
      if (!candidate) break;
      candidate.hours -= 1;
      diff += 1;
    }
  }

  return scaled.map((item) => ({ ...item.mod, hours: item.hours }));
}

export function buildAttachment4Syllabus(
  course: ForeignTrackCourse,
  credits: number,
  semester: SemesterCode,
): ExportedAttachment4Syllabus {
  const totalHours = Math.round(credits * 16);
  const baseTotal = Math.max(1, course.videoHours + course.practiceHours);
  const videoHours = Math.round((course.videoHours / baseTotal) * totalHours);
  const practiceHours = totalHours - videoHours;
  const official = course.officialSyllabus;
  const resolved = resolveForeignSyllabus(course);

  return {
    code: course.id,
    basicInfo: {
      name: course.name,
      originalTitle: course.originalTitle,
      credits,
      totalHours,
      videoHours,
      practiceHours,
      targetAudience: '2025级智能制造工程（人工智能新工科大师班）学生',
      semester: SEMESTER_LABELS[semester] ?? semester,
      prerequisites: course.attachment4.prerequisites,
    },
    courseDescription: course.summary,
    teachingObjectives: course.attachment4.objectives,
    resourcesAndPlatform: {
      university: course.university,
      organization: course.organization,
      courseUrl: course.url,
      officialSyllabusUrl: official?.sourceUrl,
      references: official?.references,
      term: official?.term,
      instructor: resolved.instructor.value,
      textbooks: course.attachment4.textbooks,
      platform: course.platform,
    },
    scheduleModules: {
      totalHours,
      modules: scaleModuleHours(course.attachment4.modules, totalHours),
    },
    gradingPolicy: {
      rubric: course.attachment4.gradingRubric,
      officialReference: official?.assessment ?? course.assessmentNote,
    },
    teachingRequirements:
      course.attachment4.teachingRequirements ?? DEFAULT_ATTACHMENT4_REQUIREMENTS,
  };
}

export function buildCustomAttachment4Syllabus(
  entry: ForeignEntry,
  code: string,
  semester: SemesterCode,
): ExportedAttachment4Syllabus {
  const totalHours = Math.round(entry.credits * 16);
  const videoHours = Math.round(totalHours * 0.5);
  const practiceHours = totalHours - videoHours;
  const baseModules: Attachment4Module[] = [
    { index: 1, content: '课程导入、核心概念体系与先修环境配置', hours: 8, method: '讲授 + 在线视频', objective: '知识+能力' },
    { index: 2, content: '核心理论推导与典型算法原理精讲', hours: 16, method: '视频学习 + 研讨答疑', objective: '知识目标' },
    { index: 3, content: '仿真编程实践与开源实验复现', hours: 16, method: '代码仿真 + 实践操作', objective: '能力+素养' },
    { index: 4, content: '综合项目设计、实验报告撰写与口头汇报', hours: 8, method: '汇报交流 + 评审', objective: '整体目标' },
  ];

  return {
    code,
    basicInfo: {
      name: entry.name,
      originalTitle: entry.name,
      credits: entry.credits,
      totalHours,
      videoHours,
      practiceHours,
      targetAudience: '2025级智能制造工程（人工智能新工科大师班）学生',
      semester: SEMESTER_LABELS[semester] ?? semester,
      prerequisites: '高等数学、线性代数、Python 编程基础',
    },
    courseDescription: `围绕「${entry.name}」开展国外优质公开课学习与校内导师督导实践，完成理论研习、代码复现与综合汇报，系统补强具身智能方向专业能力。`,
    teachingObjectives: {
      knowledge: `掌握 ${entry.name} 涉及的核心理论模型与工程方法。`,
      ability: '具备独立搭建仿真实验、复现关键算法并解决实际工程问题的能力。',
      literacy: '培养跨学科自主检索文献、规范撰写英文技术报告与学术表达能力。',
    },
    resourcesAndPlatform: {
      university: entry.university || '国外高校',
      organization: entry.university || '国外高校',
      courseUrl: '',
      instructor: '校内指导教师团队 + 原课程公开主讲团队',
      textbooks: ['原课程官方讲义与公开教学大纲'],
      platform: '国外高校公开课程平台与 GitHub 开源仓库',
    },
    scheduleModules: {
      totalHours,
      modules: scaleModuleHours(baseModules, totalHours),
    },
    gradingPolicy: {
      rubric: [
        { component: '平时学习', content: '在线视频学习与阶段作业', weightPct: 30, criteria: '按期提交且理论推导完整' },
        { component: '实践任务', content: '代码仿真与实验项目复现', weightPct: 40, criteria: '仿真可运行、指标复现合理' },
        { component: '期末考核', content: '综合技术报告与组会展示', weightPct: 30, criteria: '分析深入、答辩清晰规范' },
      ],
      officialReference: '平时学习 30% + 实践任务 40% + 期末考核 30%',
    },
    teachingRequirements: DEFAULT_ATTACHMENT4_REQUIREMENTS,
  };
}
