import { AlignmentType, TableRow } from 'docx';
import type { ExportedAttachment4Syllabus } from '../../types/advisor';
import {
  buildDoc,
  cell,
  FONT_HEI,
  FONT_SONG,
  fullTable,
  hSection,
  p,
  PORTRAIT_PAGE,
} from './docxPrimitives';

const HEADER_SHADING = 'EEF2F6';

export function buildAttachment4Document(syllabus: ExportedAttachment4Syllabus) {
  const {
    basicInfo,
    courseDescription,
    teachingObjectives,
    resourcesAndPlatform,
    scheduleModules,
    gradingPolicy,
    teachingRequirements,
  } = syllabus;
  const fullW = 9412;

  const infoTable = fullTable(
    [
      new TableRow({
        children: [
          cell('课程名称', { widthDxa: 2300, bold: true, shadingFill: HEADER_SHADING }),
          cell(`${basicInfo.name}（${basicInfo.originalTitle}）`, { widthDxa: 7112, bold: true }),
        ],
      }),
      new TableRow({
        children: [
          cell('学分/学时', { widthDxa: 2300, bold: true, shadingFill: HEADER_SHADING }),
          cell(
            `${basicInfo.credits} 学分 / ${basicInfo.totalHours} 学时（视频讲授 ${basicInfo.videoHours}h + 代码仿真与实践 ${basicInfo.practiceHours}h）`,
            { widthDxa: 7112 },
          ),
        ],
      }),
      new TableRow({
        children: [
          cell('适用对象', { widthDxa: 2300, bold: true, shadingFill: HEADER_SHADING }),
          cell(`${basicInfo.targetAudience}（【待填：学生姓名、学号】）`, { widthDxa: 7112 }),
        ],
      }),
      new TableRow({
        children: [
          cell('开课学期', { widthDxa: 2300, bold: true, shadingFill: HEADER_SHADING }),
          cell(basicInfo.semester, { widthDxa: 7112 }),
        ],
      }),
      new TableRow({
        children: [
          cell('先修要求', { widthDxa: 2300, bold: true, shadingFill: HEADER_SHADING }),
          cell(basicInfo.prerequisites, { widthDxa: 7112 }),
        ],
      }),
    ],
    fullW,
  );

  const scheduleTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('序号', { widthDxa: 700, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('教学内容', { widthDxa: 4212, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('学时', { widthDxa: 850, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('教学方式', { widthDxa: 1950, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('对应目标', { widthDxa: 1700, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
        ],
      }),
      ...scheduleModules.modules.map(
        (m) =>
          new TableRow({
            children: [
              cell(String(m.index), { widthDxa: 700, align: AlignmentType.CENTER, compact: true }),
              cell(m.content, { widthDxa: 4212, compact: true }),
              cell(String(m.hours), { widthDxa: 850, align: AlignmentType.CENTER, compact: true }),
              cell(m.method, { widthDxa: 1950, align: AlignmentType.CENTER, compact: true }),
              cell(m.objective, { widthDxa: 1700, align: AlignmentType.CENTER, compact: true }),
            ],
          }),
      ),
      new TableRow({
        children: [
          cell('合计', {
            widthDxa: 4912,
            columnSpan: 2,
            bold: true,
            align: AlignmentType.CENTER,
            shadingFill: HEADER_SHADING,
            compact: true,
          }),
          cell(`${scheduleModules.totalHours} 学时`, {
            widthDxa: 850,
            bold: true,
            align: AlignmentType.CENTER,
            shadingFill: HEADER_SHADING,
            compact: true,
          }),
          cell('与基本信息总学时严格一致', {
            widthDxa: 3650,
            columnSpan: 2,
            align: AlignmentType.CENTER,
            shadingFill: HEADER_SHADING,
            compact: true,
            size: 19,
            color: '334155',
          }),
        ],
      }),
    ],
    fullW,
  );

  const totalPct = gradingPolicy.rubric.reduce((s, r) => s + r.weightPct, 0);
  const gradingTable = fullTable(
    [
      new TableRow({
        tableHeader: true,
        children: [
          cell('考核环节', { widthDxa: 1600, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('考核内容', { widthDxa: 3512, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('占比', { widthDxa: 900, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
          cell('评价标准', { widthDxa: 3400, bold: true, align: AlignmentType.CENTER, shadingFill: HEADER_SHADING, compact: true }),
        ],
      }),
      ...gradingPolicy.rubric.map(
        (r) =>
          new TableRow({
            children: [
              cell(r.component, { widthDxa: 1600, align: AlignmentType.CENTER, bold: true, compact: true }),
              cell(r.content, { widthDxa: 3512, compact: true }),
              cell(`${r.weightPct}%`, { widthDxa: 900, align: AlignmentType.CENTER, compact: true }),
              cell(r.criteria, { widthDxa: 3400, compact: true }),
            ],
          }),
      ),
      new TableRow({
        children: [
          cell('合计', {
            widthDxa: 5112,
            columnSpan: 2,
            bold: true,
            align: AlignmentType.CENTER,
            shadingFill: HEADER_SHADING,
            compact: true,
          }),
          cell(`${totalPct}%`, {
            widthDxa: 900,
            bold: true,
            align: AlignmentType.CENTER,
            shadingFill: HEADER_SHADING,
            compact: true,
          }),
          cell(`原课官方考核依据：${gradingPolicy.officialReference}`, {
            widthDxa: 3400,
            shadingFill: HEADER_SHADING,
            compact: true,
            size: 18,
            color: '334155',
          }),
        ],
      }),
    ],
    fullW,
  );

  const onlineCourseText = [
    `${resourcesAndPlatform.university} · ${basicInfo.originalTitle}`,
    `主讲教师：${resourcesAndPlatform.instructor}`,
    resourcesAndPlatform.term ? `参考学期：${resourcesAndPlatform.term}` : null,
    resourcesAndPlatform.courseUrl ? `课程主页：${resourcesAndPlatform.courseUrl}` : null,
    resourcesAndPlatform.officialSyllabusUrl
      ? `官方大纲：${resourcesAndPlatform.officialSyllabusUrl}`
      : null,
    resourcesAndPlatform.references?.length
      ? `补充参考：${resourcesAndPlatform.references.join('；')}`
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  const children = [
    p('未来技术学院人工智能（新工科大师班）一生一策培养方案', {
      align: AlignmentType.CENTER,
      font: FONT_HEI,
      size: 24,
      spacingBefore: 60,
      spacingAfter: 60,
    }),
    p(`《${basicInfo.name}》课程教学大纲`, {
      align: AlignmentType.CENTER,
      bold: true,
      font: FONT_HEI,
      size: 32,
      spacingBefore: 40,
      spacingAfter: 120,
    }),
    p('本模板适用于大师班个性化培养方案中确需新建的课程，已有课程原则上使用学校现行课程教学大纲。', {
      align: AlignmentType.CENTER,
      size: 19,
      color: '475569',
      spacingAfter: 160,
    }),

    hSection('一、课程基本信息', 22, 100),
    infoTable,

    hSection('二、课程简介', 22, 160),
    p(courseDescription, { firstLine: 420, size: 21 }),

    hSection('三、教学目标', 22, 140),
    p(`1. 知识目标：${teachingObjectives.knowledge}`, { size: 21 }),
    p(`2. 能力目标：${teachingObjectives.ability}`, { size: 21 }),
    p(`3. 素养目标：${teachingObjectives.literacy}`, { size: 21 }),

    hSection('四、教学资源与平台', 22, 140),
    p(`☑ 国外在线课程：\n${onlineCourseText}`, { size: 20 }),
    p(`☑ 教材/参考资料：\n${resourcesAndPlatform.textbooks.join('；')}`, { size: 20 }),
    p(`☑ 教学平台：${resourcesAndPlatform.platform}`, { size: 20 }),

    hSection('五、教学内容与学时安排', 22, 140),
    scheduleTable,

    hSection('六、考核方式与成绩评定', 22, 140),
    gradingTable,

    hSection('七、教学要求', 22, 140),
    ...teachingRequirements.map((req, idx) => p(`${idx + 1}. ${req}`, { size: 21 })),

    p('课程大纲制定教师：【待填：导师姓名】', {
      align: AlignmentType.RIGHT,
      font: FONT_SONG,
      size: 21,
      spacingBefore: 240,
      spacingAfter: 60,
    }),
    p('制定日期：【待填：2026年  月  日】', {
      align: AlignmentType.RIGHT,
      font: FONT_SONG,
      size: 21,
    }),
  ];

  return buildDoc([{ properties: PORTRAIT_PAGE, children }]);
}
