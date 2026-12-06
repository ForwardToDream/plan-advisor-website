import { AlignmentType, TableRow } from 'docx';
import type { ExportedAttachment4Syllabus } from '../../types/advisor';
import { ph } from '../placeholderUtils';
import {
  type ExportIdentity,
  formatUtcPlus8Date,
  resolveIdentityComposite,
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
  p,
  PORTRAIT_PAGE,
} from './docxPrimitives';

export function buildAttachment4Document(
  syllabus: ExportedAttachment4Syllabus,
  identity?: Partial<ExportIdentity>,
  now: Date = new Date(),
) {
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
  const labelCell = { widthDxa: 2300, bold: true, font: FONT_SONG } as const;
  const hdr = { bold: true, font: FONT_SONG, align: AlignmentType.CENTER, compact: true, size: 19 } as const;
  const issueDate = formatUtcPlus8Date(now);
  const studentAudienceSuffix = resolveIdentityComposite(
    [
      { value: identity?.studentName, placeholder: ph('studentName') },
      { value: identity?.studentId, placeholder: ph('studentId') },
    ],
    '、',
    ph('studentNameAndId'),
  );
  const advisorTeacher = resolveIdentityField(identity?.advisorName, ph('advisorName'));

  const infoTable = fullTable(
    [
      new TableRow({
        children: [
          cell('课程名称', labelCell),
          cell(`${basicInfo.name}（${basicInfo.originalTitle}）`, { widthDxa: 7112, bold: true, font: FONT_FANGSONG }),
        ],
      }),
      new TableRow({
        children: [
          cell('学分/学时', labelCell),
          cell(
            `${basicInfo.credits} 学分 / ${basicInfo.totalHours} 学时（视频讲授 ${basicInfo.videoHours} 学时，代码仿真与实践 ${basicInfo.practiceHours} 学时）`,
            { widthDxa: 7112, font: FONT_FANGSONG },
          ),
        ],
      }),
      new TableRow({
        children: [
          cell('适用对象', labelCell),
          cell(`${basicInfo.targetAudience}（${studentAudienceSuffix}）`, { widthDxa: 7112, font: FONT_FANGSONG }),
        ],
      }),
      new TableRow({
        children: [
          cell('开课学期', labelCell),
          cell(basicInfo.semester, { widthDxa: 7112, font: FONT_FANGSONG }),
        ],
      }),
      new TableRow({
        children: [
          cell('先修要求', labelCell),
          cell(basicInfo.prerequisites, { widthDxa: 7112, font: FONT_FANGSONG }),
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
          cell('序号', { ...hdr, widthDxa: 700 }),
          cell('教学内容', { ...hdr, widthDxa: 4212 }),
          cell('学时', { ...hdr, widthDxa: 850 }),
          cell('教学方式', { ...hdr, widthDxa: 1950 }),
          cell('对应目标', { ...hdr, widthDxa: 1700 }),
        ],
      }),
      ...scheduleModules.modules.map(
        (m) =>
          new TableRow({
            children: [
              cell(String(m.index), { widthDxa: 700, align: AlignmentType.CENTER, font: FONT_FANGSONG, compact: true, size: 19 }),
              cell(m.content, { widthDxa: 4212, font: FONT_FANGSONG, compact: true, size: 19 }),
              cell(String(m.hours), { widthDxa: 850, align: AlignmentType.CENTER, font: FONT_FANGSONG, compact: true, size: 19 }),
              cell(m.method, { widthDxa: 1950, align: AlignmentType.CENTER, font: FONT_FANGSONG, compact: true, size: 19 }),
              cell(m.objective, { widthDxa: 1700, align: AlignmentType.CENTER, font: FONT_FANGSONG, compact: true, size: 19 }),
            ],
          }),
      ),
      new TableRow({
        children: [
          cell('合计', { ...hdr, widthDxa: 4912, columnSpan: 2 }),
          cell(`${scheduleModules.totalHours} 学时`, { ...hdr, widthDxa: 850 }),
          cell('', { widthDxa: 3650, columnSpan: 2, compact: true }),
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
          cell('考核环节', { ...hdr, widthDxa: 1600 }),
          cell('考核内容', { ...hdr, widthDxa: 3512 }),
          cell('占比', { ...hdr, widthDxa: 900 }),
          cell('评价标准', { ...hdr, widthDxa: 3400 }),
        ],
      }),
      ...gradingPolicy.rubric.map(
        (r) =>
          new TableRow({
            children: [
              cell(r.component, { widthDxa: 1600, align: AlignmentType.CENTER, bold: true, font: FONT_SONG, compact: true, size: 19 }),
              cell(r.content, { widthDxa: 3512, font: FONT_FANGSONG, compact: true, size: 19 }),
              cell(`${r.weightPct}%`, { widthDxa: 900, align: AlignmentType.CENTER, font: FONT_FANGSONG, compact: true, size: 19 }),
              cell(r.criteria, { widthDxa: 3400, font: FONT_FANGSONG, compact: true, size: 19 }),
            ],
          }),
      ),
      new TableRow({
        children: [
          cell('合计', { ...hdr, widthDxa: 5112, columnSpan: 2 }),
          cell(`${totalPct}%`, { ...hdr, widthDxa: 900 }),
          cell('', { widthDxa: 3400, compact: true }),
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
      size: 26,
      spacingBefore: 60,
      spacingAfter: 60,
    }),
    p(`《${basicInfo.name}》课程教学大纲`, {
      align: AlignmentType.CENTER,
      bold: true,
      font: FONT_HEI,
      size: 32,
      spacingBefore: 40,
      spacingAfter: 160,
    }),

    hSection('一、课程基本信息', 22, 100),
    infoTable,

    hSection('二、课程简介', 22, 160),
    p(courseDescription, { firstLine: 420, font: FONT_FANGSONG, size: 21 }),

    hSection('三、教学目标', 22, 140),
    p(`1. 知识目标：${teachingObjectives.knowledge}`, { font: FONT_FANGSONG, size: 21 }),
    p(`2. 能力目标：${teachingObjectives.ability}`, { font: FONT_FANGSONG, size: 21 }),
    p(`3. 素养目标：${teachingObjectives.literacy}`, { font: FONT_FANGSONG, size: 21 }),

    hSection('四、教学资源与平台', 22, 140),
    p(`☑ 国外在线课程：\n${onlineCourseText}`, { font: FONT_FANGSONG, size: 20 }),
    p(`☑ 教材/参考资料：\n${resourcesAndPlatform.textbooks.join('；')}`, { font: FONT_FANGSONG, size: 20 }),
    p(`☑ 教学平台：${resourcesAndPlatform.platform}`, { font: FONT_FANGSONG, size: 20 }),

    hSection('五、教学内容与学时安排', 22, 140),
    scheduleTable,

    hSection('六、考核方式与成绩评定', 22, 140),
    gradingTable,

    hSection('七、教学要求', 22, 140),
    ...teachingRequirements.map((req, idx) => p(`${idx + 1}. ${req}`, { font: FONT_FANGSONG, size: 21 })),

    p(`课程大纲制定教师：${advisorTeacher}`, {
      align: AlignmentType.RIGHT,
      font: FONT_FANGSONG,
      size: 21,
      spacingBefore: 240,
      spacingAfter: 60,
    }),
    p(`制定日期：${issueDate}`, {
      align: AlignmentType.RIGHT,
      font: FONT_FANGSONG,
      size: 21,
    }),
  ];

  return buildDoc([{ properties: PORTRAIT_PAGE, children }]);
}
