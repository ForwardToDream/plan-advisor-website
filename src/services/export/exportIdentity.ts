import { ph } from '../placeholderUtils';

export interface ExportIdentity {
  studentName: string;
  studentId: string;
  studentClass: string;
  advisorName: string;
  advisorTitle: string;
  advisorCollege: string;
  advisorDirection: string;
  advisorBio: string;
}

export const EMPTY_EXPORT_IDENTITY: ExportIdentity = {
  studentName: '',
  studentId: '',
  studentClass: '',
  advisorName: '',
  advisorTitle: '',
  advisorCollege: '',
  advisorDirection: '',
  advisorBio: '',
};

const UTC_PLUS_8_OFFSET_MS = 8 * 60 * 60 * 1000;

/** Format current wall-clock date strictly in UTC+8 (Asia/Shanghai) as `YYYY年M月D日`. */
export function formatUtcPlus8Date(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() + UTC_PLUS_8_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  return `${year}年${month}月${day}日`;
}

/** Resolve a single optional field to its trimmed value or a declared placeholder token. */
export function resolveIdentityField(
  raw: string | undefined,
  placeholder = ph('generic'),
): string {
  const trimmed = raw?.trim();
  return trimmed ? trimmed : placeholder;
}

/** Combine multiple optional fields; returns `allEmptyPlaceholder` if all are empty. */
export function resolveIdentityComposite(
  parts: ReadonlyArray<{ value?: string; placeholder: string }>,
  separator: string,
  allEmptyPlaceholder: string,
): string {
  const hasAny = parts.some((item) => Boolean(item.value?.trim()));
  if (!hasAny) return allEmptyPlaceholder;
  return parts
    .map((item) => resolveIdentityField(item.value, item.placeholder))
    .join(separator);
}

function sanitizeZipSegment(raw: string): string {
  return raw.replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '');
}

/** Build the ZIP archive filename matching school email instructions (`姓名-班级-专业.zip`) when provided. */
export function buildExportZipFilename(identity?: Partial<ExportIdentity>): string {
  const name = sanitizeZipSegment(identity?.studentName?.trim() ?? '');
  const cls = sanitizeZipSegment(identity?.studentClass?.trim() ?? '');
  if (!name && !cls) {
    return '【姓名-班级-智能制造工程】一生一策培养方案材料.zip';
  }
  return `${name || '【待填姓名】'}-${cls || '【待填班级】'}-智能制造工程.zip`;
}
