import {
  AlignmentType,
  BorderStyle,
  Document,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  type ISectionOptions,
  type TableVerticalAlign,
} from 'docx';
import { splitPlaceholderSegments } from '../placeholderUtils';

export const FONT_SONG = { ascii: 'Times New Roman', eastAsia: '宋体', hAnsi: 'Times New Roman' };
export const FONT_HEI = { ascii: 'Times New Roman', eastAsia: '黑体', hAnsi: 'Times New Roman' };
export const FONT_FANGSONG = { ascii: 'Times New Roman', eastAsia: '仿宋', hAnsi: 'Times New Roman' };

const TABLE_BORDER = { style: BorderStyle.SINGLE, size: 6, color: '000000' } as const;
const CELL_BORDERS = {
  top: TABLE_BORDER,
  bottom: TABLE_BORDER,
  left: TABLE_BORDER,
  right: TABLE_BORDER,
} as const;

const CELL_MARGINS = {
  top: 80,
  bottom: 80,
  left: 110,
  right: 110,
} as const;

const COMPACT_MARGINS = {
  top: 50,
  bottom: 50,
  left: 65,
  right: 65,
} as const;

interface RunOptions {
  bold?: boolean;
  italics?: boolean;
  size?: number;
  font?: typeof FONT_SONG;
}

export const DOCX_PLACEHOLDER_COLOR = 'DC2626';

/**
 * Split text containing newlines into valid OOXML TextRun nodes.
 * Regular text stays strict monochrome black; `「待填...」` placeholders render in bold red on yellow highlight so nothing is missed.
 */
export function textToRuns(text: string, opts: RunOptions = {}): TextRun[] {
  const {
    bold = false,
    italics = false,
    size = 21,
    font = FONT_FANGSONG,
  } = opts;
  const lines = String(text ?? '').split('\n');
  const runs: TextRun[] = [];
  lines.forEach((line, idx) => {
    if (idx > 0) {
      runs.push(new TextRun({ break: 1, size, font }));
    }
    const segments = splitPlaceholderSegments(line);
    for (const seg of segments) {
      if (seg.isPlaceholder) {
        runs.push(
          new TextRun({
            text: seg.text,
            bold: true,
            italics,
            size,
            font,
            color: DOCX_PLACEHOLDER_COLOR,
            highlight: 'yellow',
          }),
        );
      } else {
        runs.push(new TextRun({ text: seg.text, bold, italics, size, font, color: '000000' }));
      }
    }
  });
  return runs;
}

export function p(
  text: string | TextRun[],
  opts: {
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingBefore?: number;
    spacingAfter?: number;
    line?: number;
    firstLine?: number;
    pageBreakBefore?: boolean;
    keepNext?: boolean;
  } & RunOptions = {},
): Paragraph {
  const {
    align = AlignmentType.LEFT,
    spacingBefore = 40,
    spacingAfter = 80,
    line = 300,
    firstLine,
    pageBreakBefore = false,
    keepNext = false,
    ...runOpts
  } = opts;
  return new Paragraph({
    alignment: align,
    pageBreakBefore,
    keepNext,
    spacing: { before: spacingBefore, after: spacingAfter, line },
    ...(firstLine ? { indent: { firstLine } } : {}),
    children: Array.isArray(text) ? text : textToRuns(text, runOpts),
  });
}

export function hSection(text: string, size = 24, spacingBefore = 180): Paragraph {
  return p(text, {
    bold: true,
    font: FONT_HEI,
    size,
    spacingBefore,
    spacingAfter: 90,
    keepNext: true,
  });
}

export function cell(
  content: string | Paragraph[],
  opts: {
    widthPct?: number;
    widthDxa?: number;
    columnSpan?: number;
    rowSpan?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    vAlign?: TableVerticalAlign;
    compact?: boolean;
  } & RunOptions = {},
): TableCell {
  const {
    widthPct,
    widthDxa,
    columnSpan,
    rowSpan,
    align = AlignmentType.LEFT,
    vAlign = VerticalAlign.CENTER,
    compact = false,
    ...runOpts
  } = opts;
  const children = Array.isArray(content)
    ? content
    : [
        p(content, {
          align,
          spacingBefore: 15,
          spacingAfter: 15,
          line: compact ? 240 : 270,
          ...runOpts,
        }),
      ];

  return new TableCell({
    ...(columnSpan && columnSpan > 1 ? { columnSpan } : {}),
    ...(rowSpan && rowSpan > 1 ? { rowSpan } : {}),
    verticalAlign: vAlign,
    margins: compact ? COMPACT_MARGINS : CELL_MARGINS,
    borders: CELL_BORDERS,
    ...(widthDxa
      ? { width: { size: widthDxa, type: WidthType.DXA } }
      : widthPct !== undefined
      ? { width: { size: widthPct, type: WidthType.PERCENTAGE } }
      : {}),
    children,
  });
}

export function fullTable(rows: TableRow[], widthDxa?: number): Table {
  return new Table({
    layout: TableLayoutType.FIXED,
    width: widthDxa
      ? { size: widthDxa, type: WidthType.DXA }
      : { size: 100, type: WidthType.PERCENTAGE },
    rows,
  });
}

export const PORTRAIT_PAGE: ISectionOptions['properties'] = {
  page: {
    size: { width: 11906, height: 16838, orientation: PageOrientation.PORTRAIT },
    margin: { top: 1134, bottom: 1134, left: 1247, right: 1247 },
  },
};

export const LANDSCAPE_PAGE: ISectionOptions['properties'] = {
  page: {
    // docx v9 swaps width/height when orientation=LANDSCAPE, so pass portrait dims (11906x16838) to emit w="16838" h="11906"
    size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE },
    margin: { top: 850, bottom: 850, left: 850, right: 850 },
  },
};

export function buildDoc(sections: ISectionOptions[]): Document {
  return new Document({
    creator: '2025级智能制造大师班一生一策规划助手',
    sections,
  });
}
