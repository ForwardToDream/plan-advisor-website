import { AlignmentType, TableRow } from 'docx';
import type { CourseCatalogRecord } from '../courseCatalog';
import type { AdvisorPlanState, EvaluatedPlan } from '../../types/advisor';
import {
  buildAttachment1CurriculumTable,
  fmtAttachment1Num,
  loadAttachment1CatalogHours,
} from './attachment1CurriculumTable';
import {
  type ExportIdentity,
  resolveIdentityField,
} from './exportIdentity';
import {
  buildDoc,
  cell,
  FONT_FANGSONG,
  FONT_HEI,
  FONT_SONG,
  fullTable,
  hSection,
  LANDSCAPE_PAGE,
  p,
  PORTRAIT_PAGE,
} from './docxPrimitives';

export { loadAttachment1CatalogHours };

export function buildAttachment1Document(
  plan: AdvisorPlanState,
  evaluated: EvaluatedPlan,
  catalogMap: Map<string, CourseCatalogRecord> = new Map(),
  identity?: Partial<ExportIdentity>,
) {
  const portraitW = 9412;
  const landscapeW = 15138;
  const totalCredits150 = Number((90 + evaluated.totalMajorCredits).toFixed(2));
  const hdr = { bold: true, font: FONT_SONG, align: AlignmentType.CENTER, compact: true, size: 19 } as const;

  const advisorTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('姓名', { ...hdr, widthDxa: 1400 }),
          cell('职称', { ...hdr, widthDxa: 1200 }),
          cell('所属二级学院名称', { ...hdr, widthDxa: 2200 }),
          cell('研究方向', { ...hdr, widthDxa: 2100 }),
          cell('个人简介', { ...hdr, widthDxa: 2512 }),
        ],
      }),
      new TableRow({
        children: [
          cell(resolveIdentityField(identity?.advisorName), { widthDxa: 1400, align: AlignmentType.CENTER, font: FONT_FANGSONG, size: 19 }),
          cell(resolveIdentityField(identity?.advisorTitle), { widthDxa: 1200, align: AlignmentType.CENTER, font: FONT_FANGSONG, size: 19 }),
          cell(resolveIdentityField(identity?.advisorCollege), { widthDxa: 2200, align: AlignmentType.CENTER, font: FONT_FANGSONG, size: 19 }),
          cell(resolveIdentityField(identity?.advisorDirection), {
            widthDxa: 2100,
            align: identity?.advisorDirection?.trim() ? AlignmentType.LEFT : AlignmentType.CENTER,
            font: FONT_FANGSONG,
            size: 19,
          }),
          cell(resolveIdentityField(identity?.advisorBio), {
            widthDxa: 2512,
            align: identity?.advisorBio?.trim() ? AlignmentType.LEFT : AlignmentType.CENTER,
            font: FONT_FANGSONG,
            size: 19,
          }),
        ],
      }),
    ],
    portraitW,
  );

  const majorCreditTargetText = evaluated.isExact60
    ? '60.0'
    : `60.0（实排 ${evaluated.totalMajorCredits}）`;
  const summaryRows: Array<{
    sys?: string;
    sysSpan?: number;
    cat: string;
    req: string;
    elec: string;
    tot?: string;
    totSpan?: number;
  }> = [
    { sys: '思政课程-勿动', cat: '思政类', req: '16.0(+2)', elec: '2', tot: '18.0' },
    { sys: '通识课程-勿动', cat: '通识类', req: '', elec: '4.0', tot: '4.0' },
    { sys: '基础课程-勿动', sysSpan: 5, cat: '数学类', req: '21.5', elec: '', tot: '49.0', totSpan: 5 },
    { cat: '自然科学类', req: '9', elec: '（2.0）' },
    { cat: '计算思维类', req: '6.5', elec: '' },
    { cat: '智能基础类', req: '9', elec: '' },
    { cat: '工程基础类', req: '3.0', elec: '（2.0）' },
    {
      sys: '专业课程',
      sysSpan: 4,
      cat: '所在专业核心课程 注（1）',
      req: fmtAttachment1Num(evaluated.bucketCredits.core),
      elec: '',
      tot: majorCreditTargetText,
      totSpan: 4,
    },
    {
      cat: '导师指定重点课程（可使用国外高水平课程）注（2）',
      req: fmtAttachment1Num(evaluated.bucketCredits.foreign_new),
      elec: fmtAttachment1Num(evaluated.bucketCredits.school_focus),
    },
    { cat: '项目制训练 注（3）', req: fmtAttachment1Num(evaluated.bucketCredits.project), elec: '' },
    { cat: '毕业设计（论文）注（4）', req: String(plan.thesisCredits), elec: '' },
    { sys: '素质课程-勿动', sysSpan: 4, cat: '体育类', req: '3.0', elec: '', tot: '19.0', totSpan: 4 },
    { cat: '外语类', req: '2.0', elec: '' },
    { cat: '人文素质类', req: '', elec: '2.0' },
    { cat: '书院类', req: '12.0', elec: '' },
  ];

  const creditSummaryTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('课程体系', { ...hdr, widthDxa: 1900, rowSpan: 2 }),
          cell('课程类别', { ...hdr, widthDxa: 4212, rowSpan: 2 }),
          cell('学分要求', { ...hdr, widthDxa: 3300, columnSpan: 3 }),
        ],
      }),
      new TableRow({
        tableHeader: true,
        children: [
          cell('必修', { ...hdr, widthDxa: 1050 }),
          cell('选修', { ...hdr, widthDxa: 1050 }),
          cell('合计', { ...hdr, widthDxa: 1200 }),
        ],
      }),
      ...summaryRows.map((row) => {
        const cells = [];
        if (row.sys !== undefined) {
          cells.push(
            cell(row.sys, {
              widthDxa: 1900,
              ...(row.sysSpan ? { rowSpan: row.sysSpan } : {}),
              align: AlignmentType.CENTER,
              bold: true,
              font: FONT_SONG,
              compact: true,
              size: 19,
            }),
          );
        }
        cells.push(cell(row.cat, { widthDxa: 4212, font: FONT_SONG, compact: true, size: 19 }));
        cells.push(cell(row.req, { widthDxa: 1050, font: FONT_SONG, align: AlignmentType.CENTER, compact: true, size: 19 }));
        cells.push(cell(row.elec, { widthDxa: 1050, font: FONT_SONG, align: AlignmentType.CENTER, compact: true, size: 19 }));
        if (row.tot !== undefined) {
          cells.push(
            cell(row.tot, {
              widthDxa: 1200,
              ...(row.totSpan ? { rowSpan: row.totSpan } : {}),
              align: AlignmentType.CENTER,
              bold: true,
              font: FONT_SONG,
              compact: true,
              size: 19,
            }),
          );
        }
        return new TableRow({ children: cells });
      }),
      new TableRow({
        children: [
          cell('合计', { ...hdr, widthDxa: 6112, columnSpan: 2 }),
          cell('-', { widthDxa: 1050, font: FONT_SONG, align: AlignmentType.CENTER, compact: true, size: 19 }),
          cell('-', { widthDxa: 1050, font: FONT_SONG, align: AlignmentType.CENTER, compact: true, size: 19 }),
          cell(String(totalCredits150), { ...hdr, widthDxa: 1200 }),
        ],
      }),
    ],
    portraitW,
  );

  // Official template provides 8 numbered rows + total row (10 rows total)
  const coreCourses = evaluated.courses.filter((c) => c.bucket === 'core');
  const coreTableRows = Math.max(8, coreCourses.length);
  const coreListTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('序号', { ...hdr, widthDxa: 1200 }),
          cell('课程名称', { ...hdr, widthDxa: 6412 }),
          cell('学分', { ...hdr, widthDxa: 1800 }),
        ],
      }),
      ...Array.from({ length: coreTableRows }, (_, idx) => {
        const c = coreCourses[idx];
        return new TableRow({
          children: [
            cell(String(idx + 1), { widthDxa: 1200, font: FONT_SONG, align: AlignmentType.CENTER, compact: true, size: 19 }),
            cell(c ? `${c.name}（${c.code}）` : '', { widthDxa: 6412, font: FONT_SONG, compact: true, size: 19 }),
            cell(c ? String(c.credits) : '', { widthDxa: 1800, font: FONT_SONG, align: AlignmentType.CENTER, compact: true, size: 19 }),
          ],
        });
      }),
      new TableRow({
        children: [
          cell('合计', { ...hdr, widthDxa: 7612, columnSpan: 2 }),
          cell(String(evaluated.bucketCredits.core), { ...hdr, widthDxa: 1800 }),
        ],
      }),
    ],
    portraitW,
  );

  const curriculumTable = buildAttachment1CurriculumTable(evaluated, catalogMap, landscapeW);

  const section1Children = [
    p('附件1  人工智能（新工科大师班）一生一策本科生人才培养方案', {
      align: AlignmentType.CENTER,
      bold: true,
      font: FONT_SONG,
      size: 28,
      spacingAfter: 80,
    }),
    p('执行学院：未来技术学院    2025年入学适用    四年制本科生', {
      align: AlignmentType.CENTER,
      font: FONT_FANGSONG,
      size: 22,
      spacingAfter: 160,
    }),

    hSection('一、专业名称'),
    p('专业名称：智能制造工程（新工科大师班）', { bold: true, size: 22 }),
    p(
      `本方案的“非书院类”课程中，与对应的常规专业培养方案相同（或极相似）的课程总学分是（ ${evaluated.strictImOverlapCredits} ）分`,
      { size: 22, spacingAfter: 120 },
    ),

    hSection('二、导师信息'),
    advisorTable,

    hSection('三、专业培养目标'),
    p(
      '面向智能制造与机器人前沿发展需求，围绕未来技术学院培养科技创新领军人才的目标定位，依托智能制造工程专业基础与人工智能交叉学科优势，培养具备扎实数理力学功底、掌握机器人动力学与控制、智能感知及自主决策核心理论与工程方法，并具有较强科研创新与系统实现能力的复合型工程科技人才。',
      { firstLine: 440, size: 22 },
    ),

    hSection('四、专业毕业要求'),
    p('1. 专业基础：掌握力学、机械设计制造、测控与机器人系统基础理论，具备扎实的智能制造工程学科知识结构。', { size: 22 }),
    p('2. 交叉创新：掌握机器学习、三维视觉感知、优化控制与系统建模仿真方法，能够针对智能制造与机器人领域复杂工程问题提出有效解决方案。', { size: 22 }),
    p('3. 科研实践：通过项目制训练与毕业设计，具备独立文献调研、实验设计、系统开发、数据分析与规范撰写技术文档的能力。', { size: 22 }),
    p('4. 国际视野与协作：具备跟踪国际学术前沿与研读外文专业文献的能力，具有良好的工程伦理意识、学术表达与团队协作素养。', { size: 22 }),

    hSection('五、毕业学分要求'),
    creditSummaryTable,
    p('说明：上表中，思政课程、通识课程、基础课程和素质课程原则上不调整，由未来技术学院统一设定。本硕贯通总学分不低于164学分；本博贯通总学分不低于165学分。', {
      size: 20,
      spacingBefore: 80,
      spacingAfter: 120,
    }),

    p('注（1）所在专业核心课程：各专业提供核心课程清单（附件2），可结合导师定制进行调整并填写下面列表：', {
      size: 21,
    }),
    p('专业核心课程列表', {
      align: AlignmentType.CENTER,
      bold: true,
      font: FONT_HEI,
      size: 22,
      spacingBefore: 80,
      spacingAfter: 80,
    }),
    coreListTable,
    p('注（2）导师指定重点课程：可从学校现有课程中选择；如需引入国外高水平课程资源并新建课程，填写附件4课程教学大纲。', {
      size: 20,
      spacingBefore: 100,
    }),
    p('注（3）项目制训练：项目制训练为必须纳入环节，每名学生至少完成一项。可采用以下两种方式：一是依托学校已有课程，按照项目制方式组织教学；二是依托导师（团队）科研项目开展训练，经审核认定相应学分（2—6学分），须填写附件3。', {
      size: 20,
    }),
    p('注（4）毕业设计（论文）：原则上按照所选专业培养方案规定的毕业设计（论文）学分执行。', {
      size: 20,
    }),
  ];

  const section2Children = [
    hSection('六、专业课程体系及教学计划', 24, 40),
    curriculumTable,
    p('注1：依托已有课程开展项目制训练的，填写实际课程信息；', { size: 18, spacingBefore: 80 }),
    p('注2：引入国外高水平课程资源并新建课程的，填写附件4；', { size: 18 }),
    p('注3：项目制训练-未来：依托导师科研项目开展项目制训练并申请学分认定的，填写附件3。', { size: 18 }),
  ];

  return buildDoc([
    { properties: PORTRAIT_PAGE, children: section1Children },
    { properties: LANDSCAPE_PAGE, children: section2Children },
  ]);
}
