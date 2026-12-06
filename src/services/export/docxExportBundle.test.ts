import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { buildDefaultPresetPlan, evaluateAdvisorPlan } from '../smartSolver';
import { DOCX_PLACEHOLDER_COLOR } from './docxPrimitives';
import { buildExportZipBytes } from './docxExportBundle';
import { buildExportZipFilename, formatUtcPlus8Date } from './exportIdentity';

function readDocxXml(docxBytes: Uint8Array): string {
  const inner = unzipSync(docxBytes);
  const docXml = inner['word/document.xml'];
  expect(docXml).toBeDefined();
  return strFromU8(docXml);
}

/** Verify official black-and-white styling: zero table shading, and ONLY `「待填...」` runs use red + yellow highlight. */
function expectOfficialXmlWithHighlightedPlaceholders(xml: string, options: { expectHasPlaceholders: boolean }) {
  expect(xml).not.toContain('<w:shd');
  const runs = [...xml.matchAll(/<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g)].map((m) => m[1]);
  let highlightedCount = 0;
  for (const runXml of runs) {
    const colorMatch = runXml.match(/<w:color w:val="([^"]+)"/);
    const highlightMatch = runXml.match(/<w:highlight w:val="([^"]+)"/);
    const text = [...runXml.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join('');
    if (text.includes('「待填')) {
      expect(colorMatch?.[1]?.toUpperCase()).toBe(DOCX_PLACEHOLDER_COLOR);
      expect(highlightMatch?.[1]).toBe('yellow');
      highlightedCount += 1;
    } else {
      if (colorMatch) {
        expect(colorMatch[1].toUpperCase()).toBe('000000');
      }
      expect(highlightMatch).toBeNull();
    }
  }
  if (options.expectHasPlaceholders) {
    expect(highlightedCount).toBeGreaterThan(0);
  } else {
    expect(highlightedCount).toBe(0);
  }
}

describe('docx and zip Attachment 1/3/4 native export', () => {
  it('generates valid pure-monochrome editable docx files for Attachments 1, 3, 4 and packages them into a zip', async () => {
    const plan = buildDefaultPresetPlan();
    plan.selectedCoreIds = ['1000326411010']; // Mark 理论力学C as core for Attachment 1 list
    plan.projects[0] = {
      ...plan.projects[0],
      title: '多模态视触觉灵巧操作',
      credits: 6,
      sem: '3-1',
      trackType: 'engineering',
    };
    plan.foreignCourses[0] = {
      ...plan.foreignCourses[0],
      credits: 2.5,
      sem: '3-1',
    };

    const evaluated = evaluateAdvisorPlan(plan);
    const { zipBytes, files } = await buildExportZipBytes(plan, evaluated);
    const entries = unzipSync(zipBytes);
    const names = Object.keys(entries);

    expect(names).toHaveLength(files.length);
    expect(names.some((n) => n.startsWith('附件1-'))).toBe(true);
    expect(names.filter((n) => n.startsWith('附件3-'))).toHaveLength(plan.projects.length);
    expect(names.filter((n) => n.startsWith('附件4-'))).toHaveLength(plan.foreignCourses.length);
    expect(names).toContain('培养方案配置备份.json');

    // Inspect Attachment 1 XML (monochrome official layout + true A4 landscape Section 2 + highlighted placeholders)
    const att1Name = names.find((n) => n.startsWith('附件1-'))!;
    const att1Xml = readDocxXml(entries[att1Name]);
    expectOfficialXmlWithHighlightedPlaceholders(att1Xml, { expectHasPlaceholders: true });
    expect(att1Xml).toContain('<w:pgSz w:w="11906" w:h="16838" w:orient="portrait"/>');
    expect(att1Xml).toContain('<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>');
    expect(att1Xml).toContain('智能制造工程（新工科大师班）');
    expect(att1Xml).toContain('「待填」');
    expect(att1Xml).not.toContain('可按个人研究方向微调');
    expect(att1Xml).not.toContain('37.5 cr');
    expect(att1Xml).toContain('理论力学C（1000326411010）');
    expect(att1Xml).toContain('多模态视触觉灵巧操作');
    expect(att1Xml).toContain('1000325210010');
    expect(att1Xml).toContain('数字化学习');
    expect(att1Xml).toContain('149.5学分');

    // Inspect Attachment 3 #1 XML (official 2-col layout + monochrome Appendix A + highlighted placeholders)
    const att3Name = names.find((n) => n.startsWith('附件3-1-'))!;
    const att3Xml = readDocxXml(entries[att3Name]);
    expectOfficialXmlWithHighlightedPlaceholders(att3Xml, { expectHasPlaceholders: true });
    expect(att3Xml).toContain('项目制训练-未来（多模态视触觉灵巧操作）');
    expect(att3Xml).toContain('「待填：姓名 / 学号 / 班级」');
    expect(att3Xml).toContain('2027年9月 — 2028年1月');
    expect(att3Xml).toContain('144 学时');
    expect(att3Xml).not.toContain('★');
    expect(att3Xml).not.toContain('标准参考');
    expect(att3Xml).toContain('过程考核');

    // Inspect Attachment 4 #1 XML (monochrome FangSong + highlighted placeholders + scaled 2.5 cr -> 40h strictly conserved)
    const att4Name = names.find((n) => n.startsWith('附件4-1-'))!;
    const att4Xml = readDocxXml(entries[att4Name]);
    expectOfficialXmlWithHighlightedPlaceholders(att4Xml, { expectHasPlaceholders: true });
    expect(att4Xml).toContain(plan.foreignCourses[0].name);
    expect(att4Xml).toContain('40 学时');
    expect(att4Xml).toContain('☑ 国外在线课程');
    expect(att4Xml).toContain('100%');
    expect(att4Xml).toContain('「待填：导师姓名」');
    expect(att4Xml).not.toContain('本模板适用于');
    expect(att4Xml).not.toContain('与课程基本信息总学时一致');
    expect(att4Xml).not.toContain('原课官方考核依据');
  }, 20000);

  it('injects temporary student/advisor identity and UTC+8 issue date across Attachments 1/3/4 without leaking into JSON backup', async () => {
    // 2026-12-06T16:30:00Z is 2026-12-07 00:30:00 in UTC+8
    const utcBoundaryDate = new Date('2026-12-06T16:30:00Z');
    expect(formatUtcPlus8Date(utcBoundaryDate)).toBe('2026年12月7日');

    const identity = {
      studentName: '张三',
      studentId: '202512345',
      studentClass: '未来2501',
      advisorName: '李四',
      advisorTitle: '教授',
      advisorCollege: '机械工程学院',
      advisorDirection: '具身智能与机器人控制',
      advisorBio: '国家杰青，长期从事智能机器人系统研究。',
    };
    expect(buildExportZipFilename()).toBe('「姓名-班级-智能制造工程」一生一策培养方案材料.zip');
    expect(buildExportZipFilename(identity)).toBe('张三-未来2501-智能制造工程.zip');
    expect(buildExportZipFilename({ studentName: '张三' })).toBe('张三-「待填班级」-智能制造工程.zip');

    const plan = buildDefaultPresetPlan();
    plan.projects = plan.projects.map((p, i) => ({ ...p, title: `具身智能实战${i + 1}` }));
    const evaluated = evaluateAdvisorPlan(plan);
    const { zipBytes } = await buildExportZipBytes(plan, evaluated, identity, utcBoundaryDate);
    const entries = unzipSync(zipBytes);
    const names = Object.keys(entries);

    const att1Xml = readDocxXml(entries[names.find((n) => n.startsWith('附件1-'))!]);
    expectOfficialXmlWithHighlightedPlaceholders(att1Xml, { expectHasPlaceholders: false });
    expect(att1Xml).toContain('李四');
    expect(att1Xml).toContain('教授');
    expect(att1Xml).toContain('机械工程学院');
    expect(att1Xml).toContain('具身智能与机器人控制');
    expect(att1Xml).not.toContain('「待填」');

    const att3Xml = readDocxXml(entries[names.find((n) => n.startsWith('附件3-1-'))!]);
    expect(att3Xml).toContain('李四 / 机械工程学院');
    expect(att3Xml).toContain('张三 / 202512345 / 未来2501');
    expect(att3Xml).toContain('2026年12月7日');
    // Four-party signature dates remain blank
    expect(att3Xml).toContain('年    月    日');

    const att4Xml = readDocxXml(entries[names.find((n) => n.startsWith('附件4-1-'))!]);
    expectOfficialXmlWithHighlightedPlaceholders(att4Xml, { expectHasPlaceholders: false });
    expect(att4Xml).toContain('张三、202512345');
    expect(att4Xml).toContain('课程大纲制定教师：李四');
    expect(att4Xml).toContain('制定日期：2026年12月7日');

    // Privacy check: JSON backup must never include ephemeral identity fields
    const backupJson = strFromU8(entries['培养方案配置备份.json']);
    expect(backupJson).not.toContain('202512345');
    expect(backupJson).not.toContain('未来2501');
    expect(backupJson).not.toContain('国家杰青');
  }, 20000);
});
