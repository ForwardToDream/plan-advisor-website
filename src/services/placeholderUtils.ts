/** Declarative placeholder dictionary (i18n-key style) shared across UI and .docx exports. */
export const PLACEHOLDER_LABELS = {
  generic: '待填',
  studentName: '待填：姓名',
  studentId: '待填：学号',
  studentClass: '待填：班级',
  studentNameAndId: '待填：姓名、学号',
  studentSummary: '待填：姓名 / 学号 / 班级',
  advisorName: '待填：导师姓名',
  advisorCollege: '待填：所属学院',
  advisorSummary: '待填：导师姓名 / 所属学院',
  projectSource: '待填：依托科研项目名称及编号',
  projectProblem: '待填：具体研究或工程问题',
  projectPlatform: '待填：实验软件或硬件平台',
  projectLiterature: '待填：核心书籍与参考文献',
  projectTools: '待填：编程语言、仿真软件及开发工具',
  projectHardware: '待填：实验室计算资源或硬件设备',
  projectPaperOutcome: '待填：论文或研究报告题目及核心指标',
  projectEngOutcome: '待填：系统模块、原型或算法指标',
} as const;

export type PlaceholderKey = keyof typeof PLACEHOLDER_LABELS;

/** Format a declared placeholder key into its canonical token, e.g. `「待填：姓名」`. */
export function ph(key: PlaceholderKey): string {
  return `「${PLACEHOLDER_LABELS[key]}」`;
}

export interface PlaceholderSegment {
  text: string;
  isPlaceholder: boolean;
}

export interface PlaceholderRange {
  start: number;
  end: number;
  text: string;
}

const PLACEHOLDER_REGEX = /「待填[^」]*」/g;

/** Split text into alternating normal text and `「待填...」` placeholder segments. */
export function splitPlaceholderSegments(text: string): PlaceholderSegment[] {
  const input = String(text ?? '');
  if (!input) return [{ text: '', isPlaceholder: false }];

  const segments: PlaceholderSegment[] = [];
  let cursor = 0;
  for (const match of input.matchAll(PLACEHOLDER_REGEX)) {
    const start = match.index ?? 0;
    if (start > cursor) {
      segments.push({ text: input.slice(cursor, start), isPlaceholder: false });
    }
    segments.push({ text: match[0], isPlaceholder: true });
    cursor = start + match[0].length;
  }
  if (cursor < input.length) {
    segments.push({ text: input.slice(cursor), isPlaceholder: false });
  }
  return segments.length > 0 ? segments : [{ text: input, isPlaceholder: false }];
}

/** Locate all `「待填...」` placeholder spans with exact character offsets. */
export function findPlaceholderRanges(text: string): PlaceholderRange[] {
  const input = String(text ?? '');
  const ranges: PlaceholderRange[] = [];
  for (const match of input.matchAll(PLACEHOLDER_REGEX)) {
    const start = match.index ?? 0;
    ranges.push({ start, end: start + match[0].length, text: match[0] });
  }
  return ranges;
}

/** Find the placeholder covering a collapsed click cursor (`start <= pos <= end`). */
export function findPlaceholderAtCursor(text: string, pos: number): PlaceholderRange | null {
  for (const range of findPlaceholderRanges(text)) {
    if (pos >= range.start && pos <= range.end) {
      return range;
    }
  }
  return null;
}

/** Find a placeholder that should be atomically deleted when pressing Backspace/Delete at a collapsed caret. */
export function findPlaceholderForAtomicDelete(
  text: string,
  selStart: number,
  selEnd: number,
  key: 'Backspace' | 'Delete',
): PlaceholderRange | null {
  if (selStart !== selEnd) return null;
  for (const range of findPlaceholderRanges(text)) {
    if (key === 'Backspace' && selStart > range.start && selStart <= range.end) {
      return range;
    }
    if (key === 'Delete' && selStart >= range.start && selStart < range.end) {
      return range;
    }
  }
  return null;
}

/** Find the next (or previous) placeholder span relative to a cursor offset within a single field. */
export function findNextPlaceholderRange(
  text: string,
  offset: number,
  backwards = false,
): PlaceholderRange | null {
  const ranges = findPlaceholderRanges(text);
  if (!backwards) {
    return ranges.find((r) => r.start >= offset) ?? null;
  }
  for (let i = ranges.length - 1; i >= 0; i -= 1) {
    if (ranges[i].end <= offset) return ranges[i];
  }
  return null;
}

/** Count total `「待填...」` placeholders across one or more strings. */
export function countPlaceholders(texts: ReadonlyArray<string | undefined>): number {
  let total = 0;
  for (const t of texts) {
    if (t) total += findPlaceholderRanges(t).length;
  }
  return total;
}
