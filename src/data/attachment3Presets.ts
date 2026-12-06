import { PROJECT_SEMESTERS } from '../types/advisor';
import type { ProjectEntry, ProjectSemesterCode, ProjectStage, ProjectTrackType } from '../types/advisor';
import { ph } from '../services/placeholderUtils';

interface AppendixATierSpec {
  credits: 2 | 3 | 4 | 5 | 6;
  hours: number;
  level: string;
  paperStandard: string;
  engineeringStandard: string;
}

export const APPENDIX_A_TIERS: readonly AppendixATierSpec[] = [
  {
    credits: 2,
    hours: 48,
    level: '基础科研或工程实践训练',
    paperStandard: '完成文献调研、数据整理、基础实验、复现或论文部分辅助研究，形成可核验的研究记录、阶段报告等。',
    engineeringStandard: '完成较独立的基础实验、数据处理、技术验证或设计辅助任务。',
  },
  {
    credits: 3,
    hours: 72,
    level: '综合研究训练',
    paperStandard: '独立承担论文中相对完整的研究任务（如模型实现、实验设计、数据分析），形成实质性研究报告或论文初稿。',
    engineeringStandard: '完成具有一定综合性的科研子任务、系统模块或工程设计并完成基本验证。',
  },
  {
    credits: 4,
    hours: 96,
    level: '系统科研训练',
    paperStandard: '作为主要研究参与者完成论文核心研究内容，形成结构完整、具备进一步修改投稿基础的学术论文稿件。',
    engineeringStandard: '完成相对完整的科研子课题、算法模型或工程系统及相应验证。',
  },
  {
    credits: 5,
    hours: 120,
    level: '高水平科研训练',
    paperStandard: '作为主要贡献者完成较高创新性和研究深度的论文，形成面向本领域较高水平期刊／会议的成熟投稿稿件。',
    engineeringStandard: '承担技术难度较高的课题关键任务，形成较完整的系统、方法或工程成果，具备充分测试验证。',
  },
  {
    credits: 6,
    hours: 144,
    level: '前沿创新研究',
    paperStandard: '作为核心贡献者主导关键创新工作，形成面向本领域顶级期刊、顶级会议或相当水平的高质量成熟论文成果。',
    engineeringStandard: '主导完成创新性、综合复杂度和研究工作量较高的项目，形成系统性成果与较完整的分析验证材料。',
  },
];

export const APPENDIX_A_ASSESSMENT = [
  { item: '过程考核', score: 40, focus: '训练投入、任务进展、独立工作、学术规范及必要过程记录' },
  { item: '成果物考核', score: 40, focus: '成果完整性、实际贡献、工作量、技术难度和真实性' },
  { item: '专家评审', score: 20, focus: '成果水平、创新／应用价值、工作量匹配性和答辩展示' },
] as const;

const PROJECT_CALENDAR_PERIODS: Record<
  ProjectSemesterCode,
  { start: string; end: string; rangeText: string; stageRanges: [string, string, string] }
> = {
  '2-2': {
    start: '2027年2月',
    end: '2027年7月',
    rangeText: '2027年2月 — 2027年7月',
    stageRanges: ['2027年2月 — 2027年3月', '2027年4月 — 2027年5月', '2027年6月 — 2027年7月'],
  },
  '3-1': {
    start: '2027年9月',
    end: '2028年1月',
    rangeText: '2027年9月 — 2028年1月',
    stageRanges: ['2027年9月 — 2027年10月', '2027年11月 — 2027年12月', '2027年12月 — 2028年1月'],
  },
  '3-2': {
    start: '2028年2月',
    end: '2028年7月',
    rangeText: '2028年2月 — 2028年7月',
    stageRanges: ['2028年2月 — 2028年3月', '2028年4月 — 2028年5月', '2028年6月 — 2028年7月'],
  },
  '4-1': {
    start: '2028年9月',
    end: '2029年1月',
    rangeText: '2028年9月 — 2029年1月',
    stageRanges: ['2028年9月 — 2028年10月', '2028年11月 — 2028年12月', '2028年12月 — 2029年1月'],
  },
};

const DEFAULT_SEM_ORDER: readonly ProjectSemesterCode[] = ['3-1', '3-2', '2-2', '4-1', '4-1'];
const PROJECT_SEM_SET = new Set<string>(PROJECT_SEMESTERS);

export function defaultProjectSemester(index: number): ProjectSemesterCode {
  return DEFAULT_SEM_ORDER[Math.min(Math.max(0, index), DEFAULT_SEM_ORDER.length - 1)];
}

export function resolveProjectSemester(
  project: Pick<ProjectEntry, 'sem'>,
  index: number,
): ProjectSemesterCode {
  return project.sem && PROJECT_SEM_SET.has(project.sem)
    ? project.sem
    : defaultProjectSemester(index);
}

export function getProjectSemesterPeriod(sem: ProjectSemesterCode): string {
  return PROJECT_CALENDAR_PERIODS[sem].rangeText;
}

function getAppendixATier(credits: number): AppendixATierSpec {
  const rounded = Math.min(6, Math.max(2, Math.round(credits))) as 2 | 3 | 4 | 5 | 6;
  return APPENDIX_A_TIERS.find((t) => t.credits === rounded) ?? APPENDIX_A_TIERS[2];
}

export function buildGuidedProjectDefaults(
  title: string,
  credits: number,
  sem: ProjectSemesterCode,
  trackType: ProjectTrackType = 'engineering',
) {
  const tier = getAppendixATier(credits);
  const cal = PROJECT_CALENDAR_PERIODS[sem];
  const isPaper = trackType === 'paper';
  const topicHint = title || `课题——${ph('generic')}`;

  const content =
    `项目来源：${ph('projectSource')}。\n` +
    `主要任务：围绕“${topicHint}”中的${ph('projectProblem')}，开展文献调研、方案设计与实验验证：\n` +
    `（1）梳理该方向核心理论与主流技术路线；\n` +
    `（2）基于${ph('projectPlatform')}完成核心算法或系统模块开发；\n` +
    `（3）完成对比实验、定量分析与工程验证，形成完整技术报告。`;

  const objectives =
    `1. 知识目标：掌握“${topicHint}”相关的基础理论、核心算法与工程实现方法；\n` +
    `2. 能力目标：具备独立文献检索、实验设计、程序实现、系统调试与结果分析能力；\n` +
    `3. 素养目标：养成严谨求实的科研习惯与规范的学术表达能力，按要求完成 ${tier.hours} 学时训练任务。`;

  const resources =
    `1. 文献资料：${ph('projectLiterature')}；\n` +
    `2. 工具与平台：${ph('projectTools')}；\n` +
    `3. 实验条件：${ph('projectHardware')}。`;

  const stages: ProjectStage[] = [
    {
      period: cal.stageRanges[0],
      goal: `完成文献调研与技术方案论证，搭建基础实验环境并复现基线方法。`,
    },
    {
      period: cal.stageRanges[1],
      goal: isPaper
        ? `完成核心方法设计、模型实现与主要对照实验，整理阶段性实验数据与分析结果。`
        : `完成关键系统模块开发与仿真或实物测试，迭代优化核心性能指标。`,
    },
    {
      period: cal.stageRanges[2],
      goal:
        `完成补充验证与结果汇总，整理源代码与过程记录，撰写项目结题报告并录制终期答辩视频` +
        (tier.credits >= 4 ? `，按学院要求提交中期及终期材料。` : `。`),
    },
  ];

  const expectedOutcomes = isPaper
    ? `${tier.paperStandard}具体成果为：${ph('projectPaperOutcome')}。`
    : `${tier.engineeringStandard}具体成果为：${ph('projectEngOutcome')}。`;

  const deliverables =
    `1. 项目结题报告（包含研究目标、主要工作、个人贡献、工作量统计与实验结果）；\n` +
    `2. 项目成果物：${isPaper ? '学术论文初稿或研究报告、' : '软件系统或工程设计文档、'}实验数据、完整源代码及存放路径说明；\n` +
    `3. 过程佐证材料（实验记录、指导交流记录）及` +
    (tier.credits >= 4 ? `中期与终期答辩视频。` : `终期答辩视频。`);

  const completionCriteria =
    `按期完成 ${tier.hours} 学时（${tier.credits} 学分）对应研究与实践任务，成果物真实完整且符合学术规范，` +
    `通过导师审核及学院结题考核（过程考核 40%、成果物考核 40%、专家评审 20%，综合成绩达到 60 分及以上为合格）。`;

  return {
    sem,
    period: cal.rangeText,
    trackType,
    tier,
    content,
    objectives,
    resources,
    stages,
    expectedOutcomes,
    deliverables,
    completionCriteria,
  };
}

export function resolveAttachment3Dossier(project: ProjectEntry, index: number) {
  const sem = resolveProjectSemester(project, index);
  const trackType: ProjectTrackType = project.trackType ?? 'engineering';
  const defaults = buildGuidedProjectDefaults(project.title, project.credits, sem, trackType);
  return {
    title: project.title || `课题${index + 1}——${ph('generic')}`,
    credits: project.credits,
    hours: defaults.tier.hours,
    sem,
    period: defaults.period,
    trackType,
    tier: defaults.tier,
    content: project.content?.trim() ? project.content : defaults.content,
    objectives: project.objectives?.trim() ? project.objectives : defaults.objectives,
    resources: project.resources?.trim() ? project.resources : defaults.resources,
    stages: project.stages && project.stages.length > 0 ? project.stages : defaults.stages,
    expectedOutcomes: project.expectedOutcomes?.trim()
      ? project.expectedOutcomes
      : defaults.expectedOutcomes,
    deliverables: project.deliverables?.trim() ? project.deliverables : defaults.deliverables,
    completionCriteria: project.completionCriteria?.trim()
      ? project.completionCriteria
      : defaults.completionCriteria,
  };
}
