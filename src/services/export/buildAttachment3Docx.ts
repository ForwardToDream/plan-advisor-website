import { AlignmentType, TableRow } from 'docx';
import {
  APPENDIX_A_ASSESSMENT,
  APPENDIX_A_TIERS,
  resolveAttachment3Dossier,
} from '../../data/attachment3Presets';
import { SEMESTER_LABELS } from '../../types/advisor';
import type { ProjectEntry } from '../../types/advisor';
import {
  buildDoc,
  cell,
  FONT_HEI,
  FONT_SONG,
  fullTable,
  hSection,
  p,
  PORTRAIT_PAGE,
  textToRuns,
} from './docxPrimitives';

const HEADER_SHADING = 'EEF2F6';
const ACTIVE_TIER_SHADING = 'E8F5E9';

const GUIDELINES: ReadonlyArray<{ heading: string; items: string[] }> = [
  {
    heading: '一、培养目标与基本原则',
    items: [
      '项目制训练结合学生学术兴趣、专业基础和个人发展方向，依托导师科研项目或工程实践任务开展，重点培养自主学习、科研创新、工程实践和解决实际问题的能力。',
    ],
  },
  {
    heading: '二、导师职责',
    items: [
      '1. 项目方向确定：紧扣学科前沿、国家战略需求与专业培养要求，确定项目研究/实践方向。',
      '2. 实施计划制定：明确项目周期内各阶段时间节点、任务内容、考核标准与学习要求。',
      '3. 学习资源提供：梳理项目所需核心知识点、理论工具、技术方法，提供学习资料与参考资源。',
      '4. 全过程指导：定期开展线上/线下指导，跟踪项目进度，解决实施过程中的问题。',
      '5. 成果审核验收：严格把关项目成果真实性与规范性，完成成果验收与学分认定审核。',
    ],
  },
  {
    heading: '三、学生职责',
    items: [
      '1. 执行项目计划：严格按照时间节点完成各阶段学习、实践与成果产出任务。',
      '2. 主动汇报沟通：定期向导师汇报项目进展，及时反馈问题并配合调整计划。',
      '3. 保障成果质量：独立完成项目内容，杜绝学术不端，确保成果符合学分置换要求。',
      '4. 完成签字确认：配合完成任务书四方签字，确认项目实施与学分置换相关约定。',
    ],
  },
  {
    heading: '四、项目变更与退出',
    items: [
      '1. 项目需严格按计划执行，不得随意变更学分、方向、周期；',
      '2. 确需延期/变更/终止，须由学生+导师提交书面申请，经未来技术学院、分流专业学院联合审批后方可生效，项目延期最长不超过 1 个学年；',
      '3. 无故未完成任务、成果造假者，取消学分认定，计入培养档案。',
    ],
  },
  {
    heading: '五、学分认定与成绩说明',
    items: [
      '项目制训练审核通过后，对应置换培养方案中的“项目制训练”学分，原则上成绩采用等级制评定，不参与平均绩点（GPA）计算。',
      '本任务书为“一生一策”培养方案学分置换的正式依据，分流专业学院负责审核项目内容与本专业培养方案的匹配性，四方签字后生效，作为课程审核、学分认定、过程管理与成果验收的核心文件。项目审核通过后，所有成果物纸质版与电子版均提交未来技术学院教务办公室归档；',
      '未来技术学院和分流专业学院协同统筹资源调配、全程跟踪培养进度，协调解决资源需求；',
      '本实施细则由未来技术学院和分流专业学院联合负责解释。',
    ],
  },
];

export function buildAttachment3Document(project: ProjectEntry, index: number) {
  const dossier = resolveAttachment3Dossier(project, index);
  const fullName = `项目制训练-未来（${dossier.title}）`;
  const coverWidth = 9412;
  const bodyLabelW = 2100;
  const bodyValW = 7312;

  const coverTable = fullTable(
    [
      new TableRow({
        children: [
          cell('项目名称：', { widthDxa: 3200, bold: true, shadingFill: HEADER_SHADING }),
          cell(fullName, { widthDxa: 6212, bold: true }),
        ],
      }),
      new TableRow({
        children: [
          cell('指导教师 / 及所在学院：', { widthDxa: 3200, bold: true, shadingFill: HEADER_SHADING }),
          cell('【待填：导师姓名】 / 【待填：所属二级学院】', { widthDxa: 6212, color: '334155' }),
        ],
      }),
      new TableRow({
        children: [
          cell('指导学生姓名 / 学号 / 所在班级：', { widthDxa: 3200, bold: true, shadingFill: HEADER_SHADING }),
          cell('【待填：学生姓名】 / 【待填：学号】 / 【待填：所在班级】', { widthDxa: 6212, color: '334155' }),
        ],
      }),
      new TableRow({
        children: [
          cell('分流专业：', { widthDxa: 3200, bold: true, shadingFill: HEADER_SHADING }),
          cell('智能制造工程（新工科大师班）', { widthDxa: 6212 }),
        ],
      }),
      new TableRow({
        children: [
          cell('拟置换学分（建议2-6学分）：', { widthDxa: 3200, bold: true, shadingFill: HEADER_SHADING }),
          cell(`${dossier.credits} 学分`, { widthDxa: 6212, bold: true }),
        ],
      }),
      new TableRow({
        children: [
          cell('对应总学时（按1学分=24学时核定）：', { widthDxa: 3200, bold: true, shadingFill: HEADER_SHADING }),
          cell(`${dossier.hours} 学时`, { widthDxa: 6212, bold: true }),
        ],
      }),
      new TableRow({
        children: [
          cell('项目起止时间：', { widthDxa: 3200, bold: true, shadingFill: HEADER_SHADING }),
          cell(`${dossier.period}（修读学期：${SEMESTER_LABELS[dossier.sem]}）`, { widthDxa: 6212 }),
        ],
      }),
    ],
    coverWidth,
  );

  const stageLines = dossier.stages
    .map((st, sIdx) => `第${sIdx + 1}阶段（${st.period}）：${st.goal}`)
    .join('\n');

  const taskTable = fullTable(
    [
      new TableRow({
        children: [
          cell(
            [
              p('项目内容与培养目标', { bold: true, font: FONT_HEI, size: 21 }),
              p('（填写项目来源、拟解决的问题、主要研究或实践任务，以及学生预期掌握的知识、技能与能力，简要说明与个人培养方案的关系。）', {
                size: 18,
                color: '475569',
              }),
            ],
            { widthDxa: bodyLabelW, shadingFill: HEADER_SHADING },
          ),
          cell(
            [
              p([
                ...textToRuns('项目内容：\n', { bold: true }),
                ...textToRuns(dossier.content),
              ], { spacingAfter: 120 }),
              p([
                ...textToRuns('培养目标：\n', { bold: true }),
                ...textToRuns(dossier.objectives),
              ]),
            ],
            { widthDxa: bodyValW, columnSpan: 2 },
          ),
        ],
      }),
      new TableRow({
        children: [
          cell('学习资源与实施计划', { widthDxa: bodyLabelW, bold: true, font: FONT_HEI, shadingFill: HEADER_SHADING }),
          cell(
            [
              p('主要学习资源（必要的书籍、论文、课程、软件工具或实验平台等）：', { bold: true }),
              p(dossier.resources, { spacingAfter: 120 }),
              p('分阶段实施计划：', { bold: true }),
              p(stageLines),
            ],
            { widthDxa: bodyValW, columnSpan: 2 },
          ),
        ],
      }),
      new TableRow({
        children: [
          cell(
            [
              p('预期成果与结题安排', { bold: true, font: FONT_HEI, size: 21 }),
              p('（根据项目实际任务和申报学分，明确预期成果及结题要求，具体参照附录 A 执行。）', {
                size: 18,
                color: '475569',
              }),
            ],
            { widthDxa: bodyLabelW, shadingFill: HEADER_SHADING },
          ),
          cell(
            [
              p(
                `本项目申报 ${dossier.credits} 学分（对应 ${dossier.hours} 学时，参照附录 A「${dossier.tier.level}」· ${
                  dossier.trackType === 'paper' ? '科研论文类' : '其他科研/工程项目类'
                }）：`,
                { bold: true, spacingAfter: 90 },
              ),
              p([
                ...textToRuns('1. 预期成果：', { bold: true }),
                ...textToRuns(dossier.expectedOutcomes),
              ]),
              p([
                ...textToRuns('2. 成果提交形式及佐证材料：\n', { bold: true }),
                ...textToRuns(dossier.deliverables),
              ]),
              p([
                ...textToRuns('3. 项目完成标准：\n', { bold: true }),
                ...textToRuns(dossier.completionCriteria),
              ]),
              p('结题原则上提交结题报告、成果材料和答辩视频。论文发表、专利授权或竞赛获奖等不作为取得学分的必要条件。', {
                size: 19,
                color: '475569',
                spacingBefore: 60,
              }),
            ],
            { widthDxa: bodyValW, columnSpan: 2 },
          ),
        ],
      }),
      new TableRow({
        children: [
          cell('四方签字确认', {
            widthDxa: bodyLabelW,
            rowSpan: 2,
            bold: true,
            font: FONT_HEI,
            shadingFill: HEADER_SHADING,
          }),
          cell('导师签字：【待签】\n\n                    年    月    日', { widthDxa: 3656 }),
          cell('学生签字：【待签】\n\n                    年    月    日', { widthDxa: 3656 }),
        ],
      }),
      new TableRow({
        children: [
          cell('分流专业学院教学负责人签字：【待签】\n\n                    年    月    日', { widthDxa: 3656 }),
          cell('未来技术学院教学负责人签字：【待签】\n\n                    年    月    日', { widthDxa: 3656 }),
        ],
      }),
    ],
    coverWidth,
  );

  const appendixTierTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('学分', { widthDxa: 680, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('学时', { widthDxa: 760, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('训练层次', { widthDxa: 1550, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('科研论文类项目参考标准', { widthDxa: 3211, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('其他科研／工程项目参考标准', { widthDxa: 3211, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
        ],
      }),
      ...APPENDIX_A_TIERS.map((tier) => {
        const fill = tier.credits === dossier.credits ? ACTIVE_TIER_SHADING : undefined;
        return new TableRow({
          children: [
            cell(tier.credits === dossier.credits ? `${tier.credits} ★` : String(tier.credits), {
              widthDxa: 680,
              align: AlignmentType.CENTER,
              bold: tier.credits === dossier.credits,
              shadingFill: fill,
              compact: true,
              size: 18,
            }),
            cell(String(tier.hours), {
              widthDxa: 760,
              align: AlignmentType.CENTER,
              bold: tier.credits === dossier.credits,
              shadingFill: fill,
              compact: true,
              size: 18,
            }),
            cell(tier.level, {
              widthDxa: 1550,
              bold: tier.credits === dossier.credits,
              shadingFill: fill,
              compact: true,
              size: 18,
            }),
            cell(tier.paperStandard, { widthDxa: 3211, shadingFill: fill, compact: true, size: 18 }),
            cell(tier.engineeringStandard, { widthDxa: 3211, shadingFill: fill, compact: true, size: 18 }),
          ],
        });
      }),
    ],
    coverWidth,
  );

  const assessmentTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('考核环节', { widthDxa: 1800, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('分值', { widthDxa: 1000, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('重点评价内容', { widthDxa: 6612, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
        ],
      }),
      ...APPENDIX_A_ASSESSMENT.map(
        (row) =>
          new TableRow({
            children: [
              cell(row.item, { widthDxa: 1800, align: AlignmentType.CENTER, bold: true, compact: true, size: 19 }),
              cell(String(row.score), { widthDxa: 1000, align: AlignmentType.CENTER, compact: true, size: 19 }),
              cell(row.focus, { widthDxa: 6612, compact: true, size: 19 }),
            ],
          }),
      ),
    ],
    coverWidth,
  );

  const children = [
    p('未来技术学院', { align: AlignmentType.CENTER, font: FONT_HEI, size: 28, spacingBefore: 240, spacingAfter: 120 }),
    p('大师班“一生一策”项目制训练任务书', {
      align: AlignmentType.CENTER,
      bold: true,
      font: FONT_HEI,
      size: 36,
      spacingBefore: 60,
      spacingAfter: 300,
    }),
    coverTable,
    p('本任务书用于依托导师（团队）科研项目开展项目制训练、申请相应课程学分的情形。依托已有课程实施项目制教学的，原则上按原课程要求执行，无需重复填写本任务书。', {
      size: 19,
      color: '334155',
      spacingBefore: 260,
      spacingAfter: 400,
    }),
    p('未来技术学院', { align: AlignmentType.RIGHT, font: FONT_SONG, size: 22, spacingAfter: 60 }),
    p('【待填：2026年  月  日】', { align: AlignmentType.RIGHT, font: FONT_SONG, size: 22, spacingAfter: 120 }),

    p('未来技术学院大师班“一生一策”项目制训练实施细则', {
      align: AlignmentType.CENTER,
      bold: true,
      font: FONT_HEI,
      size: 28,
      pageBreakBefore: true,
      spacingAfter: 160,
    }),
    ...GUIDELINES.flatMap((sec) => [
      hSection(sec.heading, 22, 140),
      ...sec.items.map((line) => p(line, { size: 20, firstLine: 400, spacingAfter: 60 })),
    ]),
    p('大连理工大学未来技术学院', { align: AlignmentType.RIGHT, size: 20, spacingBefore: 200, spacingAfter: 40 }),
    p('2026年11月', { align: AlignmentType.RIGHT, size: 20 }),

    p(`项目任务与实施计划（${dossier.title}）`, {
      align: AlignmentType.CENTER,
      bold: true,
      font: FONT_HEI,
      size: 26,
      pageBreakBefore: true,
      spacingAfter: 160,
    }),
    taskTable,

    p('附录A：2025级新工科大师班“一生一策”项目制训练学分认定与结题要求', {
      align: AlignmentType.CENTER,
      bold: true,
      font: FONT_HEI,
      size: 24,
      pageBreakBefore: true,
      spacingAfter: 140,
    }),
    hSection('一、学分与训练任务要求', 21, 100),
    p('以训练学时、实际工作量、任务复杂程度和完成质量作为主要认定依据，不将论文、专利、竞赛获奖等外部成果设置为必备条件（★ 标示本项目当前申报档位）。', {
      size: 19,
      spacingAfter: 90,
    }),
    appendixTierTable,
    p('分档使用说明：①“面向某类期刊／会议”是申报阶段的成果定位，应以具体研究内容、质量和学生贡献证明支撑，不能仅凭拟投稿目标确定学分；②论文作者排序、是否发表不是唯一依据，应重点核对学生承担的研究任务；③跨学科项目可按实际研究任务组合参照相应标准；④同一成果不得重复用于多门课程认定学分。', {
      size: 18,
      color: '334155',
      spacingBefore: 90,
      spacingAfter: 100,
    }),
    hSection('二、统一成果要求', 21, 100),
    p('（一）项目结题报告：介绍项目目标、研究或工程任务、实施过程、工作量、完成情况、本人贡献、主要成果及不足。', { size: 19 }),
    p('（二）项目成果物：至少提交一类能够证明实际工作的材料，如论文稿件、实验数据、研究报告、程序代码、模型、软件系统、图纸、样机或其他实践成果，并说明存放位置。', { size: 19 }),
    p('（三）过程佐证材料：提供与训练任务相匹配的必要学习、实验、指导或阶段进展记录，不要求按学分等级机械重复提交同类材料。', { size: 19 }),
    p('（四）答辩展示：按照学院结题工作安排提交终期答辩视频；如当期通知要求 4 学分及以上提交中期视频，则一并提交。', { size: 19 }),
    p('验收原则：重点核查申报学分对应的工作量、核心任务完成情况、成果质量和个人贡献。论文在投稿或审稿中、专利未授权等情形，可依据已形成的实际成果验收；若实际工作量或关键任务明显未达到原申报标准，应按规定补充完成、变更申报学分或重新验收。', {
      size: 19,
      color: '334155',
    }),
    hSection('三、考核与学分认定', 21, 100),
    p('（一）考核组织。采用过程考核、成果物考核、专家评审相结合的方式，按照既有结题工作的 40 分＋40 分＋20 分结构进行内部评定。', { size: 19 }),
    assessmentTable,
    p('（二）结题与成绩。内部评审按百分制综合评价，原则上达到 60 分及以上为结题合格。成绩采用等级制评定，不参与平均绩点（GPA）计算。', { size: 19, spacingBefore: 80 }),
    p('（三）学分认定。学生完成相应学时和主要任务、提交必要材料并通过结题审核后，认定相应学分。学分认定不以论文发表、专利授权或竞赛获奖作为统一必要条件。', { size: 19 }),
    p('（四）变更与补正。项目方向、学分、期限或主要预期成果发生重大变化的，须按学院规定申请变更；结题材料不完整或成果说明不足的，允许在规定期限内补充完善后复核。存在学术不端、虚报学时或伪造成果的，按相关规定处理。', { size: 19 }),
    hSection('附录A填写说明', 20, 100),
    p('1. 学生需根据自身能力与目标，在任务书中明确申报学分等级，一经提交不得随意更改；\n2. 所有成果物需保证原创性、真实性，存在学术不端者取消学分认定资格；\n3. 学分认定需完成成果验收+过程审核双达标，缺一不可；\n4. 本标准由大连理工大学未来技术学院负责解释。', {
      size: 18,
      color: '334155',
    }),
  ];

  return buildDoc([{ properties: PORTRAIT_PAGE, children }]);
}
