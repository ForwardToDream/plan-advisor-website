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

/** Extract all `「待填...」` placeholder occurrences in a string. */
export function extractPlaceholders(text: string): string[] {
  return String(text ?? '').match(PLACEHOLDER_REGEX) ?? [];
}

/** Count total `「待填...」` placeholders across one or more strings. */
export function countPlaceholders(texts: ReadonlyArray<string | undefined>): number {
  let total = 0;
  for (const t of texts) {
    if (t) total += extractPlaceholders(t).length;
  }
  return total;
}
