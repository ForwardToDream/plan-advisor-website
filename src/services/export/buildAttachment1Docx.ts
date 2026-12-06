import { AlignmentType, TableRow } from 'docx';
import attachment1FixedCoursesJson from '../../data/attachment1FixedCourses.json';
import { getCachedCatalogCourse, readCatalogCourse } from '../courseCatalog';
import type { CourseCatalogRecord } from '../courseCatalog';
import type { AdvisorPlanState, EvaluatedPlan, SolvedCourse } from '../../types/advisor';
import {
  buildDoc,
  cell,
  FONT_HEI,
  FONT_SONG,
  fullTable,
  hSection,
  LANDSCAPE_PAGE,
  p,
  PORTRAIT_PAGE,
} from './docxPrimitives';

const HEADER_SHADING = 'EEF2F6';
const ALL_11_SEMESTERS = [
  '1-1',
  '1-2',
  '1-3',
  '2-1',
  '2-2',
  '2-3',
  '3-1',
  '3-2',
  '3-3',
  '4-1',
  '4-2',
] as const;

interface Attachment1TableRowData {
  course_system: string;
  course_category: string;
  course_code: string;
  course_name: string;
  course_attr: string;
  credits: number;
  lecture_hours: number;
  digital_hours: number;
  lab_hours: number;
  computer_hours: number;
  practice_hours: number;
  design_hours: number;
  extracurricular_credits: number;
  extracurricular_hours: number;
  suggested_semesters: string[];
  credit_requirement_note: string;
}

const FIXED_ROWS = attachment1FixedCoursesJson as Attachment1TableRowData[];

function fmtNum(val: number): string {
  if (!Number.isFinite(val) || val === 0) return '';
  return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(1)));
}

function semMarksForSolvedCourse(c: SolvedCourse): string[] {
  if (c.sem === '1-1~2-1') return ['2-1'];
  if (c.sem === '跨学期') return ['3-1'];
  return [c.sem];
}

function toNumField(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function resolveCatalogHours(
  c: SolvedCourse,
  catalogMap: Map<string, CourseCatalogRecord>,
): Pick<
  Attachment1TableRowData,
  'lecture_hours' | 'digital_hours' | 'lab_hours' | 'computer_hours' | 'practice_hours' | 'design_hours'
> {
  if (c.bucket === 'project') {
    return {
      lecture_hours: 0,
      digital_hours: 0,
      lab_hours: 0,
      computer_hours: 0,
      practice_hours: Math.round(c.credits * 24),
      design_hours: 0,
    };
  }
  if (c.bucket === 'foreign_new') {
    const totalHours = Math.round(c.credits * 16);
    const baseVid = c.foreignMeta?.videoHours ?? 24;
    const basePrac = c.foreignMeta?.practiceHours ?? 24;
    const vid = Math.round((baseVid / Math.max(1, baseVid + basePrac)) * totalHours);
    return {
      lecture_hours: 0,
      digital_hours: vid,
      lab_hours: 0,
      computer_hours: 0,
      practice_hours: totalHours - vid,
      design_hours: 0,
    };
  }
  if (c.bucket === 'thesis') {
    return {
      lecture_hours: 0,
      digital_hours: 0,
      lab_hours: 0,
      computer_hours: 0,
      practice_hours: 0,
      design_hours: Math.round(c.credits * 24),
    };
  }

  const record = catalogMap.get(c.code);
  if (record?.summary) {
    const s = record.summary;
    const lec = toNumField(s.lecture_hours);
    const dig = toNumField(s.digital_hours);
    const lab = toNumField(s.lab_hours);
    const comp = toNumField(s.computer_hours);
    const prac = toNumField(s.practice_hours);
    const des = toNumField(s.design_hours);
    if (lec + dig + lab + comp + prac + des > 0) {
      return {
        lecture_hours: lec,
        digital_hours: dig,
        lab_hours: lab,
        computer_hours: comp,
        practice_hours: prac,
        design_hours: des,
      };
    }
  }

  if (c.practiceCredits > 0 && (c.fixedLecHrs === 0 || c.fixedLecHrs === null)) {
    return {
      lecture_hours: 0,
      digital_hours: 0,
      lab_hours: 0,
      computer_hours: 0,
      practice_hours: Math.round(c.credits * 16),
      design_hours: 0,
    };
  }

  return {
    lecture_hours: c.fixedLecHrs ?? Math.round(c.credits * 16),
    digital_hours: 0,
    lab_hours: 0,
    computer_hours: 0,
    practice_hours: 0,
    design_hours: 0,
  };
}

function buildRowSpans(rows: Attachment1TableRowData[], key: 'course_system' | 'course_category' | 'credit_requirement_note'): number[] {
  const spans = new Array<number>(rows.length).fill(0);
  let i = 0;
  while (i < rows.length) {
    const val = rows[i][key];
    let j = i + 1;
    while (j < rows.length && rows[j][key] === val && (key !== 'credit_requirement_note' || val !== '')) {
      j++;
    }
    spans[i] = j - i;
    i = j;
  }
  return spans;
}

export async function loadAttachment1CatalogHours(
  courses: ReadonlyArray<SolvedCourse>,
): Promise<Map<string, CourseCatalogRecord>> {
  const result = new Map<string, CourseCatalogRecord>();
  const schoolCodes = courses
    .filter((c) => c.bucket === 'core' || c.bucket === 'school_focus')
    .map((c) => c.code);

  await Promise.all(
    schoolCodes.map(async (code) => {
      const cached = getCachedCatalogCourse(code);
      if (cached) {
        result.set(code, cached);
        return;
      }
      try {
        const record = await readCatalogCourse(code);
        result.set(code, record);
      } catch {
        // Offline/test fallback uses course metadata directly
      }
    }),
  );
  return result;
}

export function buildAttachment1Document(
  plan: AdvisorPlanState,
  evaluated: EvaluatedPlan,
  catalogMap: Map<string, CourseCatalogRecord> = new Map(),
) {
  const portraitW = 9412;
  const landscapeW = 15138;

  const advisorTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('姓名', { widthDxa: 1400, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING }),
          cell('职称', { widthDxa: 1200, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING }),
          cell('所属二级学院名称', { widthDxa: 2200, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING }),
          cell('研究方向', { widthDxa: 2100, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING }),
          cell('个人简介', { widthDxa: 2512, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING }),
        ],
      }),
      new TableRow({
        children: [
          cell('【待填：导师姓名】', { widthDxa: 1400, align: AlignmentType.CENTER, color: '334155', size: 19 }),
          cell('【待填：职称】', { widthDxa: 1200, align: AlignmentType.CENTER, color: '334155', size: 19 }),
          cell('【待填：所属学院】', { widthDxa: 2200, align: AlignmentType.CENTER, color: '334155', size: 19 }),
          cell('【待填：具身智能 / 机器人】', { widthDxa: 2100, color: '334155', size: 19 }),
          cell('【待填：导师学术任职与主要科研成果简介】', { widthDxa: 2512, color: '334155', size: 19 }),
        ],
      }),
    ],
    portraitW,
  );

  const majorCreditTargetText = evaluated.isExact60
    ? '60.0'
    : `60.0（当前实排 ${evaluated.totalMajorCredits}）`;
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
      req: fmtNum(evaluated.bucketCredits.core),
      elec: '',
      tot: majorCreditTargetText,
      totSpan: 4,
    },
    {
      cat: '导师指定重点课程（可使用国外高水平课程）注（2）',
      req: fmtNum(evaluated.bucketCredits.foreign_new),
      elec: fmtNum(evaluated.bucketCredits.school_focus),
    },
    { cat: '项目制训练 注（3）', req: fmtNum(evaluated.bucketCredits.project), elec: '' },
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
          cell('课程体系', { widthDxa: 1900, rowSpan: 2, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('课程类别', { widthDxa: 4212, rowSpan: 2, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('学分要求', { widthDxa: 3300, columnSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
        ],
      }),
      new TableRow({
        tableHeader: true,
        children: [
          cell('必修', { widthDxa: 1050, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('选修', { widthDxa: 1050, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('合计', { widthDxa: 1200, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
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
              compact: true,
              size: 19,
            }),
          );
        }
        cells.push(cell(row.cat, { widthDxa: 4212, compact: true, size: 19 }));
        cells.push(cell(row.req, { widthDxa: 1050, align: AlignmentType.CENTER, compact: true, size: 19 }));
        cells.push(cell(row.elec, { widthDxa: 1050, align: AlignmentType.CENTER, compact: true, size: 19 }));
        if (row.tot !== undefined) {
          cells.push(
            cell(row.tot, {
              widthDxa: 1200,
              ...(row.totSpan ? { rowSpan: row.totSpan } : {}),
              align: AlignmentType.CENTER,
              bold: true,
              compact: true,
              size: 19,
            }),
          );
        }
        return new TableRow({ children: cells });
      }),
      new TableRow({
        children: [
          cell('合计', { widthDxa: 6112, columnSpan: 2, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('-', { widthDxa: 1050, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('-', { widthDxa: 1050, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell(String(90 + evaluated.totalMajorCredits), {
            widthDxa: 1200,
            bold: true,
            align: AlignmentType.CENTER,
            shadingFill: HEADER_SHADING,
            compact: true,
          }),
        ],
      }),
    ],
    portraitW,
  );

  const coreCourses = evaluated.courses.filter((c) => c.bucket === 'core');
  const coreTableRows = Math.max(6, coreCourses.length);
  const coreListTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('序号', { widthDxa: 1200, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('课程名称', { widthDxa: 6412, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('学分', { widthDxa: 1800, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
        ],
      }),
      ...Array.from({ length: coreTableRows }, (_, idx) => {
        const c = coreCourses[idx];
        return new TableRow({
          children: [
            cell(String(idx + 1), { widthDxa: 1200, align: AlignmentType.CENTER, compact: true }),
            cell(c ? `${c.name}（${c.code}）` : '', { widthDxa: 6412, compact: true }),
            cell(c ? String(c.credits) : '', { widthDxa: 1800, align: AlignmentType.CENTER, compact: true }),
          ],
        });
      }),
      new TableRow({
        children: [
          cell('合计', { widthDxa: 7612, columnSpan: 2, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell(String(evaluated.bucketCredits.core), {
            widthDxa: 1800,
            bold: true,
            align: AlignmentType.CENTER,
            shadingFill: HEADER_SHADING,
            compact: true,
          }),
        ],
      }),
    ],
    portraitW,
  );

  // Convert dynamic 60-credit major courses to Table #4 rows
  const coreSolved = evaluated.courses.filter((c) => c.bucket === 'core');
  const focusSolved = evaluated.courses.filter(
    (c) => c.bucket === 'school_focus' || c.bucket === 'foreign_new',
  );
  const projectSolved = evaluated.courses.filter((c) => c.bucket === 'project');
  const thesisSolved = evaluated.courses.filter((c) => c.bucket === 'thesis');

  const majorPlanRows: Attachment1TableRowData[] = [
    ...coreSolved.map((c, idx) => ({
      course_system: '专业课程',
      course_category: '所在专业核心课程',
      course_code: c.code,
      course_name: idx === 0 ? `${c.name}【1】` : c.name,
      course_attr: c.attr,
      credits: c.credits,
      ...resolveCatalogHours(c, catalogMap),
      extracurricular_credits: 0,
      extracurricular_hours: 0,
      suggested_semesters: semMarksForSolvedCourse(c),
      credit_requirement_note: '共 60 学分',
    })),
    ...focusSolved.map((c, idx) => ({
      course_system: '专业课程',
      course_category: '导师指定重点课程',
      course_code: c.bucket === 'foreign_new' ? '新建' : c.code,
      course_name:
        idx === 0 || c.bucket === 'foreign_new' ? `${c.name}【2】` : c.name,
      course_attr: c.attr,
      credits: c.credits,
      ...resolveCatalogHours(c, catalogMap),
      extracurricular_credits: 0,
      extracurricular_hours: 0,
      suggested_semesters: semMarksForSolvedCourse(c),
      credit_requirement_note: coreSolved.length === 0 ? '共 60 学分' : '共 60 学分',
    })),
    ...projectSolved.map((c) => ({
      course_system: '专业课程',
      course_category: '项目制训练',
      course_code: c.code,
      course_name: `${c.name}【3】`,
      course_attr: c.attr,
      credits: c.credits,
      ...resolveCatalogHours(c, catalogMap),
      extracurricular_credits: 0,
      extracurricular_hours: 0,
      suggested_semesters: semMarksForSolvedCourse(c),
      credit_requirement_note: '共 60 学分',
    })),
    ...thesisSolved.map((c) => ({
      course_system: '专业课程',
      course_category: '毕业设计（论文）',
      course_code: c.code,
      course_name: c.name,
      course_attr: c.attr,
      credits: c.credits,
      ...resolveCatalogHours(c, catalogMap),
      extracurricular_credits: 0,
      extracurricular_hours: 0,
      suggested_semesters: semMarksForSolvedCourse(c),
      credit_requirement_note: '共 60 学分',
    })),
  ];

  // Combine fixed rows before 素质课程, insert majorPlanRows right before 素质课程
  const insertIdx = FIXED_ROWS.findIndex((r) => r.course_system.startsWith('素质课程'));
  const preQuality = insertIdx === -1 ? FIXED_ROWS : FIXED_ROWS.slice(0, insertIdx);
  const qualityRows = insertIdx === -1 ? [] : FIXED_ROWS.slice(insertIdx);
  const allPlanRows = [...preQuality, ...majorPlanRows, ...qualityRows];

  const sysSpans = buildRowSpans(allPlanRows, 'course_system');
  const catSpans = buildRowSpans(allPlanRows, 'course_category');
  const noteSpans = buildRowSpans(allPlanRows, 'credit_requirement_note');

  // Column widths summing to 15138 DXA (26 columns)
  const colW = {
    sys: 920,
    cat: 860,
    code: 1020,
    name: 1780,
    attr: 640,
    cr: 460,
    lec: 410,
    dig: 410,
    lab: 410,
    comp: 410,
    prac: 410,
    des: 410,
    exCr: 400,
    exHr: 400,
    sem: 418, // x 11 = 4598
    req: 1600,
  };
  // sum = 920+860+1020+1780+640+460 + 2460 + 800 + 4598 + 1600 = 15138 DXA

  const table4HeaderRows = [
    new TableRow({
      tableHeader: true,
      children: [
        cell('课程体系', { widthDxa: colW.sys, rowSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 16 }),
        cell('课程类别', { widthDxa: colW.cat, rowSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 16 }),
        cell('课程编号', { widthDxa: colW.code, rowSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 16 }),
        cell('课程名称', { widthDxa: colW.name, rowSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 16 }),
        cell('课程属性', { widthDxa: colW.attr, rowSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 16 }),
        cell('课内学分', { widthDxa: colW.cr, rowSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 16 }),
        cell('课内学时', { widthDxa: colW.lec * 6, columnSpan: 6, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 16 }),
        cell('课外', { widthDxa: colW.exCr + colW.exHr, columnSpan: 2, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 16 }),
        cell('建议修读学期', { widthDxa: colW.sem * 11, columnSpan: 11, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 16 }),
        cell('学分要求', { widthDxa: colW.req, rowSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 16 }),
      ],
    }),
    new TableRow({
      tableHeader: true,
      children: [
        cell('授课', { widthDxa: colW.lec, rowSpan: 2, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 15 }),
        cell('数字化', { widthDxa: colW.dig, rowSpan: 2, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 15 }),
        cell('实践环节', { widthDxa: colW.lab * 4, columnSpan: 4, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 15 }),
        cell('学分', { widthDxa: colW.exCr, rowSpan: 2, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 15 }),
        cell('学时', { widthDxa: colW.exHr, rowSpan: 2, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 15 }),
        cell('一年级', { widthDxa: colW.sem * 3, columnSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 15 }),
        cell('二年级', { widthDxa: colW.sem * 3, columnSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 15 }),
        cell('三年级', { widthDxa: colW.sem * 3, columnSpan: 3, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 15 }),
        cell('四年级', { widthDxa: colW.sem * 2, columnSpan: 2, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 15 }),
      ],
    }),
    new TableRow({
      tableHeader: true,
      children: [
        cell('实验', { widthDxa: colW.lab, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 14 }),
        cell('上机', { widthDxa: colW.comp, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 14 }),
        cell('实践', { widthDxa: colW.prac, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 14 }),
        cell('设计', { widthDxa: colW.des, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 14 }),
        ...ALL_11_SEMESTERS.map((s) =>
          cell(s, { widthDxa: colW.sem, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true, size: 14 }),
        ),
      ],
    }),
  ];

  const curriculumTable = fullTable(
    [
      ...table4HeaderRows,
      ...allPlanRows.map((row, idx) => {
        const semSet = new Set(row.suggested_semesters);
        const cells = [];
        if (sysSpans[idx] > 0) {
          cells.push(
            cell(row.course_system, {
              widthDxa: colW.sys,
              rowSpan: sysSpans[idx],
              align: AlignmentType.CENTER,
              bold: true,
              compact: true,
              size: 15,
            }),
          );
        }
        if (catSpans[idx] > 0) {
          cells.push(
            cell(row.course_category, {
              widthDxa: colW.cat,
              rowSpan: catSpans[idx],
              align: AlignmentType.CENTER,
              compact: true,
              size: 15,
            }),
          );
        }
        cells.push(cell(row.course_code, { widthDxa: colW.code, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(row.course_name, { widthDxa: colW.name, compact: true, size: 15 }));
        cells.push(cell(row.course_attr, { widthDxa: colW.attr, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtNum(row.credits), { widthDxa: colW.cr, align: AlignmentType.CENTER, compact: true, size: 15 }));
        cells.push(cell(fmtNum(row.lecture_hours), { widthDxa: colW.lec, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtNum(row.digital_hours), { widthDxa: colW.dig, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtNum(row.lab_hours), { widthDxa: colW.lab, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtNum(row.computer_hours), { widthDxa: colW.comp, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtNum(row.practice_hours), { widthDxa: colW.prac, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtNum(row.design_hours), { widthDxa: colW.des, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtNum(row.extracurricular_credits), { widthDxa: colW.exCr, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtNum(row.extracurricular_hours), { widthDxa: colW.exHr, align: AlignmentType.CENTER, compact: true, size: 14 }));
        for (const s of ALL_11_SEMESTERS) {
          cells.push(
            cell(semSet.has(s) ? '●' : '', {
              widthDxa: colW.sem,
              align: AlignmentType.CENTER,
              compact: true,
              size: 14,
            }),
          );
        }
        if (noteSpans[idx] > 0) {
          cells.push(
            cell(row.credit_requirement_note, {
              widthDxa: colW.req,
              rowSpan: noteSpans[idx],
              compact: true,
              size: 14,
            }),
          );
        }
        return new TableRow({ children: cells });
      }),
      new TableRow({
        children: [
          cell('总学分', {
            widthDxa: 15138 - colW.req - colW.sem * 11,
            columnSpan: 14,
            bold: true,
            align: AlignmentType.CENTER,
            shadingFill: HEADER_SHADING,
            compact: true,
            size: 16,
          }),
          cell(`${90 + evaluated.totalMajorCredits} 学分`, {
            widthDxa: colW.sem * 11 + colW.req,
            columnSpan: 12,
            bold: true,
            align: AlignmentType.CENTER,
            shadingFill: HEADER_SHADING,
            compact: true,
            size: 16,
          }),
        ],
      }),
    ],
    landscapeW,
  );

  const section1Children = [
    p('附件1  人工智能（新工科大师班）一生一策本科生人才培养方案', {
      align: AlignmentType.CENTER,
      bold: true,
      font: FONT_HEI,
      size: 28,
      spacingAfter: 80,
    }),
    p('执行学院：未来技术学院    2025年入学适用    四年制本科生    【待填：学生姓名 · 学号 · 班级】', {
      align: AlignmentType.CENTER,
      font: FONT_SONG,
      size: 20,
      color: '334155',
      spacingAfter: 160,
    }),

    hSection('一、专业名称'),
    p('专业名称：智能制造工程（新工科大师班）', { bold: true }),
    p('注：***为全校工科专业任选；本方案严格对接《智能制造工程（未来技术班）本研贯通培养方案》规划专业模块。', {
      size: 19,
      color: '475569',
    }),
    p(
      `本方案的“非书院类”课程中，与对应的常规专业培养方案相同（或极相似）的课程总学分是（ ${evaluated.strictImOverlapCredits} ）分`,
      { bold: true, spacingAfter: 120 },
    ),

    hSection('二、导师信息'),
    advisorTable,

    hSection('三、专业培养目标'),
    p(
      '【可按个人研究方向微调】围绕未来技术学院“培养未来科技创新领军人才”的核心使命，依托智能制造工程学科底座与具身智能科研平台，培养具备扎实数理力学基础、机器人动力学与先进控制理论、三维视觉感知与深度强化学习（RL/VLA）交叉研发能力的高素质创新人才。毕业后能够胜任具身智能机器人系统、智能制造高端装备与人工智能前沿领域的科研攻关与系统工程架构工作。',
      { firstLine: 420 },
    ),

    hSection('四、专业毕业要求'),
    p('【可按个人培养重点微调】', { size: 19, color: '475569' }),
    p('1. 专业核心基础：扎实掌握理论力学、测控系统、机械与机器人设计与制造原理，构建机电与智能制造跨学科知识体系。'),
    p('2. 前沿交叉能力：通过导师指定高水平课程与前沿专项训练，熟练运用机器学习、三维计算机视觉、最优化控制与仿真（Isaac Lab / MuJoCo / ROS2）解决具身系统复杂问题。'),
    p('3. 科研实践能力：依托导师科研课题完成多学期项目制训练与毕业设计，具备独立文献调研、算法原型实现、实验验证与规范工程文档撰写能力（全方案严格实践学分 ≥ 37.5 cr）。'),
    p('4. 国际视野与沟通：能够直接研读国内外顶尖高校公开课程与学术文献，具备清晰的学术表达与团队协作素养。'),

    hSection('五、毕业学分要求'),
    creditSummaryTable,
    p('说明：上表中，思政课程、通识课程、基础课程和素质课程原则上不调整，由未来技术学院统一设定。本硕贯通总学分不低于 164 学分；本博贯通总学分不低于 165 学分。', {
      size: 19,
      color: '334155',
      spacingBefore: 80,
      spacingAfter: 120,
    }),

    p('注（1）所在专业核心课程：各专业提供核心课程清单（附件2），可结合导师定制进行调整并填写下面列表：', {
      size: 20,
      bold: true,
    }),
    hSection('专业核心课程列表', 21, 80),
    coreListTable,
    p('注（2）导师指定重点课程：可从学校现有课程中选择；如需引入国外高水平课程资源并新建课程，填写附件4课程教学大纲。', {
      size: 19,
      spacingBefore: 100,
    }),
    p('注（3）项目制训练：项目制训练为必须纳入环节，每名学生至少完成一项。可采用以下两种方式：一是依托学校已有课程，按照项目制方式组织教学；二是依托导师（团队）科研项目开展训练，经审核认定相应学分（2—6学分），须填写附件3。', {
      size: 19,
    }),
    p('注（4）毕业设计（论文）：原则上按照所选专业培养方案规定的毕业设计（论文）学分执行（本方案按 ${plan.thesisCredits} 学分试算）。'.replace('${plan.thesisCredits}', String(plan.thesisCredits)), {
      size: 19,
    }),
  ];

  const section2Children = [
    hSection('六、专业课程体系及教学计划', 24, 40),
    curriculumTable,
    p('注1：依托已有课程开展项目制训练的，填写实际课程信息；', { size: 18, color: '334155', spacingBefore: 80 }),
    p('注2：引入国外高水平课程资源并新建课程的，填写附件4；', { size: 18, color: '334155' }),
    p('注3：项目制训练-未来：依托导师科研项目开展项目制训练并申请学分认定的，填写附件3。', {
      size: 18,
      color: '334155',
    }),
  ];

  return buildDoc([
    { properties: PORTRAIT_PAGE, children: section1Children },
    { properties: LANDSCAPE_PAGE, children: section2Children },
  ]);
}
