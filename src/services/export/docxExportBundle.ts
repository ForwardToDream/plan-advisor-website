import { Packer, type Document } from 'docx';
import { zipSync } from 'fflate';
import { buildPlanExportJson } from '../handoffService';
import { defaultProjectTitle } from '../smartSolver';
import type { AdvisorPlanState, EvaluatedPlan } from '../../types/advisor';
import {
  buildAttachment1Document,
  loadAttachment1CatalogHours,
} from './buildAttachment1Docx';
import { buildAttachment3Document } from './buildAttachment3Docx';
import { buildAttachment4Document } from './buildAttachment4Docx';
import { buildExportZipFilename, type ExportIdentity } from './exportIdentity';

async function packDocxBytes(doc: Document): Promise<Uint8Array> {
  return new Uint8Array(await Packer.toArrayBuffer(doc));
}

interface GeneratedExportFile {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}

function sanitizeFileSegment(raw: string): string {
  return raw.replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '') || 'untitled';
}

function triggerBytesDownload(bytes: Uint8Array, filename: string, mimeType: string): void {
  const blob = new Blob([bytes as BlobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1000);
}

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const ZIP_MIME = 'application/zip';
const JSON_MIME = 'application/json;charset=utf-8';

/** Build Attachment 1, all Attachment 3 dossiers, all Attachment 4 syllabi, and JSON backup as byte buffers. */
async function buildExportFiles(
  plan: AdvisorPlanState,
  evaluated: EvaluatedPlan,
  identity?: Partial<ExportIdentity>,
  now: Date = new Date(),
): Promise<GeneratedExportFile[]> {
  const files: GeneratedExportFile[] = [];
  const catalogMap = await loadAttachment1CatalogHours(evaluated.courses);
  const jsonPayload = buildPlanExportJson(plan, evaluated);

  const att1Doc = buildAttachment1Document(plan, evaluated, catalogMap, identity);
  const att1Bytes = await packDocxBytes(att1Doc);
  files.push({
    filename: '附件1-智能制造工程大师班培养方案.docx',
    mimeType: DOCX_MIME,
    bytes: att1Bytes,
  });

  for (let i = 0; i < plan.projects.length; i += 1) {
    const proj = plan.projects[i];
    const doc = buildAttachment3Document(proj, i, identity, now);
    const bytes = await packDocxBytes(doc);
    files.push({
      filename: `附件3-${i + 1}-${sanitizeFileSegment(proj.title || defaultProjectTitle(i + 1))}.docx`,
      mimeType: DOCX_MIME,
      bytes,
    });
  }

  for (let i = 0; i < jsonPayload.attachment4Syllabi.length; i += 1) {
    const syllabus = jsonPayload.attachment4Syllabi[i];
    const doc = buildAttachment4Document(syllabus, identity, now);
    const bytes = await packDocxBytes(doc);
    files.push({
      filename: `附件4-${i + 1}-${sanitizeFileSegment(syllabus.basicInfo.name)}教学大纲.docx`,
      mimeType: DOCX_MIME,
      bytes,
    });
  }

  files.push({
    filename: '培养方案配置备份.json',
    mimeType: JSON_MIME,
    bytes: new TextEncoder().encode(JSON.stringify(jsonPayload, null, 2)),
  });

  return files;
}

export async function buildExportZipBytes(
  plan: AdvisorPlanState,
  evaluated: EvaluatedPlan,
  identity?: Partial<ExportIdentity>,
  now: Date = new Date(),
): Promise<{ zipBytes: Uint8Array; files: GeneratedExportFile[] }> {
  const files = await buildExportFiles(plan, evaluated, identity, now);
  const entries = Object.fromEntries(files.map((f) => [f.filename, f.bytes]));
  const zipBytes = zipSync(entries, { level: 6 });
  return { zipBytes, files };
}

export async function downloadAllAttachmentsZip(
  plan: AdvisorPlanState,
  evaluated: EvaluatedPlan,
  identity?: Partial<ExportIdentity>,
): Promise<void> {
  const { zipBytes } = await buildExportZipBytes(plan, evaluated, identity);
  triggerBytesDownload(zipBytes, buildExportZipFilename(identity), ZIP_MIME);
}

export async function downloadSingleAttachment1(
  plan: AdvisorPlanState,
  evaluated: EvaluatedPlan,
  identity?: Partial<ExportIdentity>,
): Promise<void> {
  const catalogMap = await loadAttachment1CatalogHours(evaluated.courses);
  const doc = buildAttachment1Document(plan, evaluated, catalogMap, identity);
  const bytes = await packDocxBytes(doc);
  triggerBytesDownload(bytes, '附件1-智能制造工程大师班培养方案.docx', DOCX_MIME);
}

export async function downloadSingleAttachment3(
  plan: AdvisorPlanState,
  projectIndex: number,
  identity?: Partial<ExportIdentity>,
): Promise<void> {
  const proj = plan.projects[projectIndex];
  if (!proj) return;
  const doc = buildAttachment3Document(proj, projectIndex, identity);
  const bytes = await packDocxBytes(doc);
  triggerBytesDownload(
    bytes,
    `附件3-${projectIndex + 1}-${sanitizeFileSegment(proj.title || defaultProjectTitle(projectIndex + 1))}.docx`,
    DOCX_MIME,
  );
}

export async function downloadSingleAttachment4(
  plan: AdvisorPlanState,
  evaluated: EvaluatedPlan,
  foreignIndex: number,
  identity?: Partial<ExportIdentity>,
): Promise<void> {
  const { attachment4Syllabi } = buildPlanExportJson(plan, evaluated);
  const syllabus = attachment4Syllabi[foreignIndex];
  if (!syllabus) return;
  const doc = buildAttachment4Document(syllabus, identity);
  const bytes = await packDocxBytes(doc);
  triggerBytesDownload(
    bytes,
    `附件4-${foreignIndex + 1}-${sanitizeFileSegment(syllabus.basicInfo.name)}教学大纲.docx`,
    DOCX_MIME,
  );
}

export function downloadPlanJsonOnly(
  plan: AdvisorPlanState,
  evaluated: EvaluatedPlan,
): void {
  const payload = buildPlanExportJson(plan, evaluated);
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const bytes = new TextEncoder().encode(JSON.stringify(payload, null, 2));
  triggerBytesDownload(bytes, `智能制造大师班方案_${stamp}.json`, JSON_MIME);
}
