import { AlignmentType, TableRow } from 'docx';
import attachment1FixedCoursesJson from '../../data/attachment1FixedCourses.json';
import { getCachedCatalogCourse, readCatalogCourse } from '../courseCatalog';
import type { CourseCatalogRecord } from '../courseCatalog';
import type { EvaluatedPlan, SolvedCourse } from '../../types/advisor';
import { cell, fullTable } from './docxPrimitives';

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

export interface Attachment1TableRowData {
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

export function fmtAttachment1Num(val: number): string {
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

function buildRowSpans(
  rows: Attachment1TableRowData[],
  key: 'course_system' | 'course_category' | 'credit_requirement_note',
): number[] {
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

/** Prefetch catalog hour breakdowns for all school courses included in the plan. */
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

/** Build the 26-column landscape curriculum schedule table (Attachment 1 Section 6). */
export function buildAttachment1CurriculumTable(
  evaluated: EvaluatedPlan,
  catalogMap: Map<string, CourseCatalogRecord>,
  landscapeWidthDxa: number,
) {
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
      course_name: idx === 0 || c.bucket === 'foreign_new' ? `${c.name}【2】` : c.name,
      course_attr: c.attr,
      credits: c.credits,
      ...resolveCatalogHours(c, catalogMap),
      extracurricular_credits: 0,
      extracurricular_hours: 0,
      suggested_semesters: semMarksForSolvedCourse(c),
      credit_requirement_note: '共 60 学分',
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
    sem: 418,
    req: 1600,
  };

  const totalCredits150 = Number((90 + evaluated.totalMajorCredits).toFixed(2));

  const headerRows = [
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

  return fullTable(
    [
      ...headerRows,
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
        cells.push(cell(fmtAttachment1Num(row.credits), { widthDxa: colW.cr, align: AlignmentType.CENTER, compact: true, size: 15 }));
        cells.push(cell(fmtAttachment1Num(row.lecture_hours), { widthDxa: colW.lec, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtAttachment1Num(row.digital_hours), { widthDxa: colW.dig, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtAttachment1Num(row.lab_hours), { widthDxa: colW.lab, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtAttachment1Num(row.computer_hours), { widthDxa: colW.comp, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtAttachment1Num(row.practice_hours), { widthDxa: colW.prac, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtAttachment1Num(row.design_hours), { widthDxa: colW.des, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtAttachment1Num(row.extracurricular_credits), { widthDxa: colW.exCr, align: AlignmentType.CENTER, compact: true, size: 14 }));
        cells.push(cell(fmtAttachment1Num(row.extracurricular_hours), { widthDxa: colW.exHr, align: AlignmentType.CENTER, compact: true, size: 14 }));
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
            widthDxa: landscapeWidthDxa - colW.req - colW.sem * 11,
            columnSpan: 14,
            bold: true,
            align: AlignmentType.CENTER,
            shadingFill: HEADER_SHADING,
            compact: true,
            size: 16,
          }),
          cell(`${totalCredits150} 学分`, {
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
    landscapeWidthDxa,
  );
}
