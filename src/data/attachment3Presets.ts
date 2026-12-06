import { PROJECT_SEMESTERS } from '../types/advisor';
import type { ProjectEntry, ProjectSemesterCode, ProjectStage, ProjectTrackType } from '../types/advisor';

export interface AppendixATierSpec {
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

export const PROJECT_CALENDAR_PERIODS: Record<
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

export function getAppendixATier(credits: number): AppendixATierSpec {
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
  const topicHint = title || '专项课题';

  const content =
    `项目来源：【请填写所依托导师科研项目名称或课题编号，例如：国家自然科学基金 / 实验室机器人课题】。\n` +
    `研究/实践内容：围绕「${topicHint}」，面向具身智能与机器人系统中的【请补充具体问题，如：视触觉操作 / 仿真向真机迁移（Sim2Real） / 运动规划控制】开展训练，主要包括：\n` +
    `（1）系统梳理关键文献与主流开源基线方案；\n` +
    `（2）基于【Isaac Lab / MuJoCo / ROS2 / 实验室硬件平台】构建可复现实验或原型模块；\n` +
    `（3）完成对照评测、消融分析与工程验证，与个人培养方案中的专业核心课及高水平课程形成理论-实践闭环。`;

  const objectives =
    `1. 知识目标：掌握「${topicHint}」涉及的核心数学原理、前沿算法体系与系统工程规范；\n` +
    `2. 能力目标：具备独立文献检索、实验方案设计、算法代码实现、真机/仿真调试与量化分析能力；\n` +
    `3. 素养目标：满足申报 ${tier.credits} 学分（${tier.hours} 学时 · ${tier.level}）工作量与学术规范要求。`;

  const resources =
    `1. 书籍与论文：【请补充 2–3 篇核心参考文献（如 CoRL / RSS / ICRA / IEEE TRO）】；\n` +
    `2. 课程与工具：【请补充关联平台与工具，如 Python / PyTorch / Isaac Lab / MuJoCo / ROS2 / Drake】；\n` +
    `3. 实验平台：导师科研团队计算服务器及【如有实机机械臂 / 四足 / 传感器平台请写明型号】。`;

  const stages: ProjectStage[] = [
    {
      period: cal.stageRanges[0],
      goal: `完成文献调研、明确「${topicHint}」技术路线与评测基准，搭建基础代码/仿真实验环境并复现核心基线。`,
    },
    {
      period: cal.stageRanges[1],
      goal: isPaper
        ? `独立承担论文中核心算法设计、模型实现与对照实验，完成主要定量结果采集与阶段性研讨报告。`
        : `完成系统关键模块开发、仿真或实物测试验证，持续定位问题并迭代改进核心指标。`,
    },
    {
      period: cal.stageRanges[2],
      goal:
        `完成全量实验消融验证、整理源码与过程记录，撰写项目结题报告并录制终期答辩演示视频` +
        (tier.credits >= 4 ? `（按学院要求，${tier.credits} 学分若通知提交中期视频则同步留存归档）。` : `。`),
    },
  ];

  const expectedOutcomes = isPaper
    ? `【${tier.level}（${tier.credits} cr / ${tier.hours}h）论文类标准参考】${tier.paperStandard}【请在此处补充拟解决的具体科学问题或目标成果名称】`
    : `【${tier.level}（${tier.credits} cr / ${tier.hours}h）工程/科研类标准参考】${tier.engineeringStandard}【请在此处补充实际搭建的系统、算法或工程成果指标】`;

  const deliverables =
    `1. 项目结题报告（阐明项目目标、研究/工程任务、个人贡献、工作量统计与实验结果）；\n` +
    `2. 实际工作成果物：${isPaper ? '学术论文初稿/投稿稿件、' : '软件系统/工程设计文档、'}完整实验数据、可运行源码（Git 仓库/压缩包）与模型权重（注明存放路径）；\n` +
    `3. 过程佐证记录（实验日志、导师指导交流记录等）与终期答辩展示视频` +
    (tier.credits >= 4 ? `（如当期通知要求 ≥4 学分提交中期视频，须一并提交）` : ``) +
    `。`;

  const completionCriteria =
    `按期足额完成 ${tier.hours} 学时（${tier.credits} 学分）训练工作量，达成预期成果物要求且无学术不端；` +
    `通过导师审核与学院内部评定（过程考核 40% + 成果物考核 40% + 专家评审 20% ≥ 60 分合格）。` +
    `注：论文发表、专利授权或竞赛获奖不作为取得学分的必备条件。`;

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
    title: project.title || `专项课题${index + 1}`,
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
