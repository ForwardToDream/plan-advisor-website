import { AlignmentType, TableRow } from 'docx';
import {
  APPENDIX_A_ASSESSMENT,
  APPENDIX_A_TIERS,
  resolveAttachment3Dossier,
} from '../../data/attachment3Presets';
import { SEMESTER_LABELS } from '../../types/advisor';
import type { ProjectEntry } from '../../types/advisor';
import {
  APPENDIX_A_ACCEPTANCE_PRINCIPLE,
  APPENDIX_A_ASSESSMENT_NOTES,
  APPENDIX_A_FILLING_GUIDE,
  APPENDIX_A_TIER_NOTES,
  APPENDIX_A_UNIFIED_OUTCOMES,
  ATTACHMENT3_GUIDELINES,
} from './attachment3Text';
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
        const isCurrent = tier.credits === dossier.credits;
        const fill = isCurrent ? ACTIVE_TIER_SHADING : undefined;
        return new TableRow({
          children: [
            cell(isCurrent ? `${tier.credits} ★` : String(tier.credits), {
              widthDxa: 680,
              align: AlignmentType.CENTER,
              bold: isCurrent,
              shadingFill: fill,
              compact: true,
              size: 18,
            }),
            cell(String(tier.hours), {
              widthDxa: 760,
              align: AlignmentType.CENTER,
              bold: isCurrent,
              shadingFill: fill,
              compact: true,
              size: 18,
            }),
            cell(tier.level, {
              widthDxa: 1550,
              bold: isCurrent,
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
    ...ATTACHMENT3_GUIDELINES.flatMap((sec) => [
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
    p(APPENDIX_A_TIER_NOTES, { size: 18, color: '334155', spacingBefore: 90, spacingAfter: 100 }),
    hSection('二、统一成果要求', 21, 100),
    ...APPENDIX_A_UNIFIED_OUTCOMES.map((line) => p(line, { size: 19 })),
    p(APPENDIX_A_ACCEPTANCE_PRINCIPLE, { size: 19, color: '334155' }),
    hSection('三、考核与学分认定', 21, 100),
    p('（一）考核组织。采用过程考核、成果物考核、专家评审相结合的方式，按照既有结题工作的 40 分＋40 分＋20 分结构进行内部评定。', { size: 19 }),
    assessmentTable,
    ...APPENDIX_A_ASSESSMENT_NOTES.map((line, idx) =>
      p(line, { size: 19, ...(idx === 0 ? { spacingBefore: 80 } : {}) }),
    ),
    hSection('附录A填写说明', 20, 100),
    p(APPENDIX_A_FILLING_GUIDE, { size: 18, color: '334155' }),
  ];

  return buildDoc([{ properties: PORTRAIT_PAGE, children }]);
}
