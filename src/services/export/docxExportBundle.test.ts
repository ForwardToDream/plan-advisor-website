import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { buildDefaultPresetPlan, evaluateAdvisorPlan } from '../smartSolver';
import { buildExportZipBytes } from './docxExportBundle';

function readDocxXml(docxBytes: Uint8Array): string {
  const inner = unzipSync(docxBytes);
  const docXml = inner['word/document.xml'];
  expect(docXml).toBeDefined();
  return strFromU8(docXml);
}

function expectMonochromeOfficialXml(xml: string) {
  expect(xml).not.toContain('<w:shd');
  const colorMatches = [...xml.matchAll(/<w:color w:val="([^"]+)"/g)].map((m) => m[1]);
  for (const val of colorMatches) {
    expect(val.toUpperCase()).toBe('000000');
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

    // Inspect Attachment 1 XML (monochrome official layout + true A4 landscape Section 2 + no AI meta-copy)
    const att1Name = names.find((n) => n.startsWith('附件1-'))!;
    const att1Xml = readDocxXml(entries[att1Name]);
    expectMonochromeOfficialXml(att1Xml);
    expect(att1Xml).toContain('<w:pgSz w:w="11906" w:h="16838" w:orient="portrait"/>');
    expect(att1Xml).toContain('<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>');
    expect(att1Xml).toContain('智能制造工程（新工科大师班）');
    expect(att1Xml).toContain('【待填】');
    expect(att1Xml).not.toContain('可按个人研究方向微调');
    expect(att1Xml).not.toContain('37.5 cr');
    expect(att1Xml).toContain('理论力学C（1000326411010）');
    expect(att1Xml).toContain('多模态视触觉灵巧操作');
    expect(att1Xml).toContain('1000325210010');
    expect(att1Xml).toContain('数字化学习');
    expect(att1Xml).toContain('149.5学分');

    // Inspect Attachment 3 #1 XML (official 2-col layout + monochrome Appendix A without decorative stars/AI labels)
    const att3Name = names.find((n) => n.startsWith('附件3-1-'))!;
    const att3Xml = readDocxXml(entries[att3Name]);
    expectMonochromeOfficialXml(att3Xml);
    expect(att3Xml).toContain('项目制训练-未来（多模态视触觉灵巧操作）');
    expect(att3Xml).toContain('【待填：姓名 / 学号 / 班级】');
    expect(att3Xml).toContain('2027年9月 — 2028年1月');
    expect(att3Xml).toContain('144 学时');
    expect(att3Xml).not.toContain('★');
    expect(att3Xml).not.toContain('标准参考');
    expect(att3Xml).toContain('过程考核');

    // Inspect Attachment 4 #1 XML (monochrome FangSong + scaled 2.5 cr -> 40h strictly conserved)
    const att4Name = names.find((n) => n.startsWith('附件4-1-'))!;
    const att4Xml = readDocxXml(entries[att4Name]);
    expectMonochromeOfficialXml(att4Xml);
    expect(att4Xml).toContain(plan.foreignCourses[0].name);
    expect(att4Xml).toContain('40 学时');
    expect(att4Xml).toContain('☑ 国外在线课程');
    expect(att4Xml).toContain('100%');
    expect(att4Xml).toContain('【待填：导师姓名】');
    expect(att4Xml).not.toContain('本模板适用于');
    expect(att4Xml).not.toContain('与课程基本信息总学时一致');
    expect(att4Xml).not.toContain('原课官方考核依据');
  }, 20000);
});
