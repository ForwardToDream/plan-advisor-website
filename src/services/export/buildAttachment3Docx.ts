import { AlignmentType, TableRow } from 'docx';
import { resolveAttachment3Dossier } from '../../data/attachment3Presets';
import { APPENDIX_A_ASSESSMENT, APPENDIX_A_TIERS } from '../../data/attachment3Presets';
import type { ProjectEntry } from '../../types/advisor';
import {
  APPENDIX_A_ACCEPTANCE_PRINCIPLE,
  APPENDIX_A_ASSESSMENT_NOTES,
  APPENDIX_A_FILLING_GUIDE,
  APPENDIX_A_TIER_NOTES,
  APPENDIX_A_UNIFIED_OUTCOMES,
  ATTACHMENT3_GUIDELINES,
} from './attachment3Text';
import { ph } from '../placeholderUtils';
import {
  type ExportIdentity,
  formatUtcPlus8Date,
  resolveIdentityComposite,
} from './exportIdentity';
import {
  buildDoc,
  cell,
  FONT_FANGSONG,
  FONT_HEI,
  FONT_SONG,
  fullTable,
  hSection,
  p,
  PORTRAIT_PAGE,
  textToRuns,
} from './docxPrimitives';

export function buildAttachment3Document(
  project: ProjectEntry,
  index: number,
  identity?: Partial<ExportIdentity>,
  now: Date = new Date(),
) {
  const dossier = resolveAttachment3Dossier(project, index);
  const fullName = `项目制训练-未来（${dossier.title}）`;
  const coverWidth = 9412;
  const halfW = coverWidth / 2;
  const issueDate = formatUtcPlus8Date(now);
  const advisorText = resolveIdentityComposite(
    [
      { value: identity?.advisorName, placeholder: ph('advisorName') },
      { value: identity?.advisorCollege, placeholder: ph('advisorCollege') },
    ],
    ' / ',
    ph('advisorSummary'),
  );
  const studentText = resolveIdentityComposite(
    [
      { value: identity?.studentName, placeholder: ph('studentName') },
      { value: identity?.studentId, placeholder: ph('studentId') },
      { value: identity?.studentClass, placeholder: ph('studentClass') },
    ],
    ' / ',
    ph('studentSummary'),
  );

  const coverTable = fullTable(
    [
      new TableRow({
        children: [
          cell('项目名称：', { widthDxa: 3400, bold: true, font: FONT_SONG }),
          cell(fullName, { widthDxa: 6012, bold: true, font: FONT_FANGSONG }),
        ],
      }),
      new TableRow({
        children: [
          cell('指导教师及所在学院：', { widthDxa: 3400, bold: true, font: FONT_SONG }),
          cell(advisorText, { widthDxa: 6012, font: FONT_FANGSONG }),
        ],
      }),
      new TableRow({
        children: [
          cell('指导学生姓名：学号：所在班级：', { widthDxa: 3400, bold: true, font: FONT_SONG }),
          cell(studentText, { widthDxa: 6012, font: FONT_FANGSONG }),
        ],
      }),
      new TableRow({
        children: [
          cell('分流专业：', { widthDxa: 3400, bold: true, font: FONT_SONG }),
          cell('智能制造工程（新工科大师班）', { widthDxa: 6012, font: FONT_FANGSONG }),
        ],
      }),
      new TableRow({
        children: [
          cell('拟置换学分（建议2-6学分）：', { widthDxa: 3400, bold: true, font: FONT_SONG }),
          cell(`${dossier.credits} 学分`, { widthDxa: 6012, bold: true, font: FONT_FANGSONG }),
        ],
      }),
      new TableRow({
        children: [
          cell('对应总学时（按1学分=24学时核定）：', { widthDxa: 3400, bold: true, font: FONT_SONG }),
          cell(`${dossier.hours} 学时`, { widthDxa: 6012, bold: true, font: FONT_FANGSONG }),
        ],
      }),
      new TableRow({
        children: [
          cell('项目起止时间：', { widthDxa: 3400, bold: true, font: FONT_SONG }),
          cell(dossier.period, { widthDxa: 6012, font: FONT_FANGSONG }),
        ],
      }),
    ],
    coverWidth,
  );

  const stageLines = dossier.stages
    .map((st, sIdx) => `第${sIdx + 1}阶段（${st.period}）：${st.goal}`)
    .join('\n');

  // Official Attachment 3 Task Table layout: 3 full-width rows (colSpan=2) + 2x2 four-party signature grid
  const taskTable = fullTable(
    [
      new TableRow({
        children: [
          cell(
            [
              p('项目内容与培养目标', { bold: true, font: FONT_HEI, size: 22, spacingAfter: 60 }),
              p([
                ...textToRuns('项目内容：\n', { bold: true, font: FONT_SONG }),
                ...textToRuns(dossier.content, { font: FONT_FANGSONG }),
              ], { spacingAfter: 100 }),
              p([
                ...textToRuns('培养目标：\n', { bold: true, font: FONT_SONG }),
                ...textToRuns(dossier.objectives, { font: FONT_FANGSONG }),
              ]),
            ],
            { widthDxa: coverWidth, columnSpan: 2 },
          ),
        ],
      }),
      new TableRow({
        children: [
          cell(
            [
              p('学习资源与实施计划', { bold: true, font: FONT_HEI, size: 22, spacingAfter: 60 }),
              p('主要学习资源（必要的书籍、论文、课程、软件工具或实验平台等）：', { bold: true, font: FONT_SONG }),
              p(dossier.resources, { font: FONT_FANGSONG, spacingAfter: 100 }),
              p('分阶段实施计划：', { bold: true, font: FONT_SONG }),
              p(stageLines, { font: FONT_FANGSONG }),
            ],
            { widthDxa: coverWidth, columnSpan: 2 },
          ),
        ],
      }),
      new TableRow({
        children: [
          cell(
            [
              p('预期成果与结题安排', { bold: true, font: FONT_HEI, size: 22, spacingAfter: 60 }),
              p([
                ...textToRuns('1. 预期成果：', { bold: true, font: FONT_SONG }),
                ...textToRuns(dossier.expectedOutcomes, { font: FONT_FANGSONG }),
              ]),
              p([
                ...textToRuns('2. 成果提交形式及佐证材料：\n', { bold: true, font: FONT_SONG }),
                ...textToRuns(dossier.deliverables, { font: FONT_FANGSONG }),
              ]),
              p([
                ...textToRuns('3. 项目完成标准：\n', { bold: true, font: FONT_SONG }),
                ...textToRuns(dossier.completionCriteria, { font: FONT_FANGSONG }),
              ]),
            ],
            { widthDxa: coverWidth, columnSpan: 2 },
          ),
        ],
      }),
      new TableRow({
        children: [
          cell('导师签字：\n\n                        年    月    日', { widthDxa: halfW, font: FONT_SONG }),
          cell('学生签字：\n\n                        年    月    日', { widthDxa: halfW, font: FONT_SONG }),
        ],
      }),
      new TableRow({
        children: [
          cell('分流专业学院教学负责人签字：\n\n                        年    月    日', { widthDxa: halfW, font: FONT_SONG }),
          cell('未来技术学院教学负责人签字：\n\n                        年    月    日', { widthDxa: halfW, font: FONT_SONG }),
        ],
      }),
    ],
    coverWidth,
  );

  const hdr = { bold: true, font: FONT_SONG, align: AlignmentType.CENTER, compact: true, size: 19 } as const;

  const appendixTierTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('学分', { ...hdr, widthDxa: 680 }),
          cell('学时', { ...hdr, widthDxa: 760 }),
          cell('训练层次', { ...hdr, widthDxa: 1550 }),
          cell('科研论文类项目参考标准', { ...hdr, widthDxa: 3211 }),
          cell('其他科研／工程项目参考标准', { ...hdr, widthDxa: 3211 }),
        ],
      }),
      ...APPENDIX_A_TIERS.map(
        (tier) =>
          new TableRow({
            children: [
              cell(String(tier.credits), { widthDxa: 680, align: AlignmentType.CENTER, font: FONT_SONG, compact: true, size: 18 }),
              cell(String(tier.hours), { widthDxa: 760, align: AlignmentType.CENTER, font: FONT_SONG, compact: true, size: 18 }),
              cell(tier.level, { widthDxa: 1550, font: FONT_SONG, compact: true, size: 18 }),
              cell(tier.paperStandard, { widthDxa: 3211, font: FONT_SONG, compact: true, size: 18 }),
              cell(tier.engineeringStandard, { widthDxa: 3211, font: FONT_SONG, compact: true, size: 18 }),
            ],
          }),
      ),
    ],
    coverWidth,
  );

  const assessmentTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('考核环节', { ...hdr, widthDxa: 1800 }),
          cell('分值', { ...hdr, widthDxa: 1000 }),
          cell('重点评价内容', { ...hdr, widthDxa: 6612 }),
        ],
      }),
      ...APPENDIX_A_ASSESSMENT.map(
        (row) =>
          new TableRow({
            children: [
              cell(row.item, { widthDxa: 1800, align: AlignmentType.CENTER, bold: true, font: FONT_SONG, compact: true, size: 19 }),
              cell(String(row.score), { widthDxa: 1000, align: AlignmentType.CENTER, font: FONT_SONG, compact: true, size: 19 }),
              cell(row.focus, { widthDxa: 6612, font: FONT_SONG, compact: true, size: 19 }),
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
      font: FONT_FANGSONG,
      size: 19,
      spacingBefore: 260,
      spacingAfter: 400,
    }),
    p('未来技术学院', { align: AlignmentType.RIGHT, font: FONT_SONG, size: 22, spacingAfter: 60 }),
    p(issueDate, { align: AlignmentType.RIGHT, font: FONT_SONG, size: 22, spacingAfter: 120 }),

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
      ...sec.items.map((line) => p(line, { font: FONT_FANGSONG, size: 21, firstLine: 420, spacingAfter: 60 })),
    ]),
    p('大连理工大学未来技术学院', { align: AlignmentType.RIGHT, font: FONT_FANGSONG, size: 21, spacingBefore: 200, spacingAfter: 40 }),
    p('2026年11月', { align: AlignmentType.RIGHT, font: FONT_FANGSONG, size: 21 }),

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
    p('以训练学时、实际工作量、任务复杂程度和完成质量作为主要认定依据，不将论文、专利、竞赛获奖等外部成果设置为必备条件。', {
      font: FONT_FANGSONG,
      size: 20,
      spacingAfter: 90,
    }),
    appendixTierTable,
    p(APPENDIX_A_TIER_NOTES, { font: FONT_FANGSONG, size: 19, spacingBefore: 90, spacingAfter: 100 }),
    hSection('二、统一成果要求', 21, 100),
    ...APPENDIX_A_UNIFIED_OUTCOMES.map((line) => p(line, { font: FONT_FANGSONG, size: 20 })),
    p(APPENDIX_A_ACCEPTANCE_PRINCIPLE, { font: FONT_FANGSONG, size: 20 }),
    hSection('三、考核与学分认定', 21, 100),
    p('（一）考核组织。采用过程考核、成果物考核、专家评审相结合的方式，按照既有结题工作的 40 分＋40 分＋20 分结构进行内部评定。', {
      font: FONT_FANGSONG,
      size: 20,
    }),
    assessmentTable,
    ...APPENDIX_A_ASSESSMENT_NOTES.map((line, idx) =>
      p(line, { font: FONT_FANGSONG, size: 20, ...(idx === 0 ? { spacingBefore: 80 } : {}) }),
    ),
    hSection('附录A填写说明', 20, 100),
    p(APPENDIX_A_FILLING_GUIDE, { font: FONT_FANGSONG, size: 19 }),
  ];

  return buildDoc([{ properties: PORTRAIT_PAGE, children }]);
}
