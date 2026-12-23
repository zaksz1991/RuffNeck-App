import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
} from 'docx';
import PptxGenJS from 'pptxgenjs';
import type { GoogleGenAI } from '@google/genai';

export interface ParsedSheetSummary {
  fileName: string;
  sheetNames: string[];
  activeSheet: string;
  totalRows: number;
  columns: string[];
  numericStats: Array<{
    column: string;
    count: number;
    sum: number;
    avg: number;
    min: number;
    max: number;
  }>;
  categoryBreakdowns: Array<{
    column: string;
    topValues: Array<{ label: string; count: number; sharePct: number }>;
  }>;
  sampleRows: Array<Record<string, string | number>>;
  allRows: Array<Record<string, string | number>>;
}

export interface ExcelDashboardResult {
  dashboardTitle: string;
  executiveSummary: string;
  kpis: Array<{ label: string; value: string; note: string }>;
  chartData: {
    title: string;
    xKey: string;
    yKey: string;
    points: Array<{ label: string; value: number }>;
  };
  secondaryChartData?: {
    title: string;
    points: Array<{ label: string; value: number }>;
  };
  detailedBreakdown: Array<{ heading: string; explanation: string }>;
  recommendations: string[];
  stats: ParsedSheetSummary['numericStats'];
  categories: ParsedSheetSummary['categoryBreakdowns'];
  columns: string[];
  totalRows: number;
  sheetNames: string[];
  sampleRows: Array<Record<string, string | number>>;
}

export interface OfficeDocResult {
  title: string;
  subtitle: string;
  documentType: string;
  executiveSummary: string;
  sections: Array<{
    heading: string;
    body: string;
    bullets: string[];
  }>;
  conclusion: string;
}

export interface PresentationResult {
  title: string;
  subtitle: string;
  author: string;
  brandName: string;
  slides: Array<{
    slideNumber: number;
    title: string;
    bullets: string[];
    kpiLabel?: string;
    kpiValue?: string;
    speakerNotes: string;
  }>;
}

export interface SpeechResult {
  title: string;
  occasion: string;
  audience: string;
  durationMinutes: number;
  estimatedWords: number;
  openingHook: string;
  fullScript: string;
  keyTakeaways: string[];
  deliveryNotes: string[];
}

function toNum(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const cleaned = v.replace(/[₦$€£,\s%]/g, '');
    if (cleaned === '') return null;
    const n = Number(cleaned);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function parseSpreadsheetBuffer(
  buffer: Buffer,
  fileName: string,
  preferredSheet?: string,
): ParsedSheetSummary {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const sheetNames = wb.SheetNames || [];
  if (sheetNames.length === 0) {
    throw new Error('The uploaded spreadsheet contains no sheets.');
  }
  const activeSheet =
    preferredSheet && sheetNames.includes(preferredSheet) ? preferredSheet : sheetNames[0];
  const ws = wb.Sheets[activeSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  if (rawRows.length === 0) {
    throw new Error('The uploaded spreadsheet sheet appears to be empty.');
  }

  const columns = Array.from(
    new Set(rawRows.slice(0, 50).flatMap((r) => Object.keys(r))),
  ).slice(0, 24);

  const numericStats: ParsedSheetSummary['numericStats'] = [];
  const categoryBreakdowns: ParsedSheetSummary['categoryBreakdowns'] = [];

  for (const col of columns) {
    const nums: number[] = [];
    const freq = new Map<string, number>();

    for (const row of rawRows) {
      const val = row[col];
      const n = toNum(val);
      if (n !== null) {
        nums.push(n);
      } else if (val !== null && val !== undefined && String(val).trim() !== '') {
        const key = String(val).trim().slice(0, 48);
        freq.set(key, (freq.get(key) || 0) + 1);
      }
    }

    if (nums.length >= Math.max(2, Math.floor(rawRows.length * 0.4))) {
      const sum = nums.reduce((a, b) => a + b, 0);
      const min = Math.min(...nums);
      const max = Math.max(...nums);
      numericStats.push({
        column: col,
        count: nums.length,
        sum: Number(sum.toFixed(2)),
        avg: Number((sum / nums.length).toFixed(2)),
        min: Number(min.toFixed(2)),
        max: Number(max.toFixed(2)),
      });
    } else if (freq.size >= 2 && freq.size <= 30) {
      const sorted = [...freq.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([label, count]) => ({
          label,
          count,
          sharePct: Number(((count / rawRows.length) * 100).toFixed(1)),
        }));
      categoryBreakdowns.push({ column: col, topValues: sorted });
    }
  }

  const normalizeRow = (r: Record<string, unknown>): Record<string, string | number> => {
    const out: Record<string, string | number> = {};
    for (const col of columns) {
      const val = r[col];
      out[col] = typeof val === 'number' ? val : String(val ?? '').slice(0, 120);
    }
    return out;
  };

  return {
    fileName,
    sheetNames,
    activeSheet,
    totalRows: rawRows.length,
    columns,
    numericStats: numericStats.slice(0, 10),
    categoryBreakdowns: categoryBreakdowns.slice(0, 6),
    sampleRows: rawRows.slice(0, 25).map(normalizeRow),
    allRows: rawRows.slice(0, 500).map(normalizeRow),
  };
}

export async function buildExcelDashboardWithAi(
  ai: GoogleGenAI,
  summary: ParsedSheetSummary,
  goalNote: string,
): Promise<{ result: ExcelDashboardResult; rawRows: Array<Record<string, string | number>> }> {
  // Build deterministic chart points from actual parsed spreadsheet data (never fabricated!)
  const primaryCat = summary.categoryBreakdowns[0];
  const primaryNum = summary.numericStats[0];

  let chartPoints: Array<{ label: string; value: number }> = [];
  let chartTitle = 'Data Overview';
  let xKey = 'Category';
  let yKey = 'Value';

  if (primaryCat && primaryNum) {
    // Real aggregation: sum primaryNum grouped by primaryCat
    const grouped = new Map<string, number>();
    for (const r of summary.allRows) {
      const cat = String(r[primaryCat.column] || 'Other').trim().slice(0, 28) || 'Other';
      const n = toNum(r[primaryNum.column]) || 0;
      grouped.set(cat, (grouped.get(cat) || 0) + n);
    }
    chartPoints = [...grouped.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([label, value]) => ({ label, value: Number(value.toFixed(2)) }));
    chartTitle = `${primaryNum.column} by ${primaryCat.column}`;
    xKey = primaryCat.column;
    yKey = primaryNum.column;
  } else if (primaryCat) {
    chartPoints = primaryCat.topValues.map((tv) => ({ label: tv.label, value: tv.count }));
    chartTitle = `Distribution by ${primaryCat.column}`;
    xKey = primaryCat.column;
    yKey = 'Count';
  } else if (primaryNum) {
    const labelCol = summary.columns.find((c) => c !== primaryNum.column) || summary.columns[0];
    chartPoints = summary.allRows.slice(0, 12).map((r, i) => ({
      label: String(r[labelCol] || `Row ${i + 1}`).slice(0, 22),
      value: Number((toNum(r[primaryNum.column]) || 0).toFixed(2)),
    }));
    chartTitle = `${primaryNum.column} Breakdown`;
    xKey = labelCol;
    yKey = primaryNum.column;
  }

  const secondaryCat = summary.categoryBreakdowns[1] || primaryCat;
  const secondaryChartData = secondaryCat
    ? {
        title: `Share by ${secondaryCat.column}`,
        points: secondaryCat.topValues.slice(0, 6).map((tv) => ({
          label: tv.label,
          value: tv.count,
        })),
      }
    : undefined;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      `Analyze this real uploaded spreadsheet "${summary.fileName}" (${summary.totalRows} rows, columns: ${summary.columns.join(', ')}).`,
      goalNote ? `User goal: ${goalNote}` : '',
      `Verified Numeric Stats:\n${JSON.stringify(summary.numericStats, null, 2)}`,
      `Verified Category Breakdowns:\n${JSON.stringify(summary.categoryBreakdowns, null, 2)}`,
      `Sample Rows (first 10):\n${JSON.stringify(summary.sampleRows.slice(0, 10), null, 2)}`,
      '',
      'Produce an executive-grade dashboard narrative using ONLY the verified numbers above. Never invent figures.',
    ]
      .filter(Boolean)
      .join('\n'),
    system_instruction:
      'You are a senior Business Intelligence & Financial Data Analyst. Give sharp, accurate, commercially useful breakdowns grounded strictly in the provided spreadsheet stats.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          dashboardTitle: { type: 'string' },
          executiveSummary: { type: 'string' },
          kpis: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                value: { type: 'string' },
                note: { type: 'string' },
              },
              required: ['label', 'value', 'note'],
            },
          },
          detailedBreakdown: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                heading: { type: 'string' },
                explanation: { type: 'string' },
              },
              required: ['heading', 'explanation'],
            },
          },
          recommendations: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'dashboardTitle',
          'executiveSummary',
          'kpis',
          'detailedBreakdown',
          'recommendations',
        ],
      },
    },
    store: false,
  });

  const aiOut = JSON.parse((interaction.output_text ?? '{}').trim()) as {
    dashboardTitle?: string;
    executiveSummary?: string;
    kpis?: Array<{ label: string; value: string; note: string }>;
    detailedBreakdown?: Array<{ heading: string; explanation: string }>;
    recommendations?: string[];
  };

  return {
    result: {
      dashboardTitle: aiOut.dashboardTitle || `${summary.fileName} — Executive Dashboard`,
      executiveSummary: aiOut.executiveSummary || '',
      kpis: (aiOut.kpis || []).slice(0, 6),
      chartData: { title: chartTitle, xKey, yKey, points: chartPoints },
      secondaryChartData,
      detailedBreakdown: (aiOut.detailedBreakdown || []).slice(0, 8),
      recommendations: (aiOut.recommendations || []).slice(0, 8),
      stats: summary.numericStats,
      categories: summary.categoryBreakdowns,
      columns: summary.columns,
      totalRows: summary.totalRows,
      sheetNames: summary.sheetNames,
      sampleRows: summary.sampleRows,
    },
    rawRows: summary.allRows,
  };
}

export async function extractWordTextFromBuffer(buffer: Buffer): Promise<string> {
  const res = await mammoth.extractRawText({ buffer });
  return (res.value || '').trim().slice(0, 20_000);
}

export async function generateWordDocWithAi(
  ai: GoogleGenAI,
  params: {
    topic: string;
    docType: string;
    audience: string;
    sourceText?: string;
    brandName: string;
  },
): Promise<OfficeDocResult> {
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      `Create a polished, commercial-grade ${params.docType} titled around: "${params.topic}".`,
      `Brand / Organization: ${params.brandName}`,
      params.audience ? `Target Audience: ${params.audience}` : '',
      params.sourceText
        ? `Reference / Uploaded Source Material to analyze, improve, or transform:\n${params.sourceText.slice(0, 12000)}`
        : '',
      '',
      'Write 5 to 7 substantive sections with executive clarity, concrete details, and crisp bullet points. No placeholder brackets.',
    ]
      .filter(Boolean)
      .join('\n'),
    system_instruction:
      'You are an executive business writer producing publication-ready Word documents (proposals, reports, SOPs, CVs, and whitepapers).',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          subtitle: { type: 'string' },
          documentType: { type: 'string' },
          executiveSummary: { type: 'string' },
          sections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                heading: { type: 'string' },
                body: { type: 'string' },
                bullets: { type: 'array', items: { type: 'string' } },
              },
              required: ['heading', 'body', 'bullets'],
            },
          },
          conclusion: { type: 'string' },
        },
        required: ['title', 'subtitle', 'documentType', 'executiveSummary', 'sections', 'conclusion'],
      },
    },
    store: false,
  });

  return JSON.parse((interaction.output_text ?? '{}').trim()) as OfficeDocResult;
}

export async function generatePresentationWithAi(
  ai: GoogleGenAI,
  params: {
    topic: string;
    slideCount: number;
    audience: string;
    sourceText?: string;
    brandName: string;
    author: string;
  },
): Promise<PresentationResult> {
  const count = Math.max(4, Math.min(14, params.slideCount));
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      `Design a commercial-grade ${count}-slide PowerPoint presentation on: "${params.topic}".`,
      `Brand: ${params.brandName} | Presenter: ${params.author}`,
      params.audience ? `Audience: ${params.audience}` : '',
      params.sourceText ? `Source Data / Content:\n${params.sourceText.slice(0, 10000)}` : '',
      '',
      'Each slide MUST have:',
      '- Crisp executive title (<= 9 words)',
      '- 3 to 5 punchy bullets (<= 14 words each, no paragraphs on slides)',
      '- Optional kpiLabel & kpiValue ONLY when backed by real input data (leave empty otherwise)',
      '- Natural, spoken presenter speakerNotes (2-4 sentences guiding delivery).',
    ]
      .filter(Boolean)
      .join('\n'),
    system_instruction:
      'You are a McKinsey-caliber presentation designer crafting clean, persuasive slide decks with realistic speaker notes.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          subtitle: { type: 'string' },
          slides: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                slideNumber: { type: 'integer' },
                title: { type: 'string' },
                bullets: { type: 'array', items: { type: 'string' } },
                kpiLabel: { type: 'string' },
                kpiValue: { type: 'string' },
                speakerNotes: { type: 'string' },
              },
              required: ['slideNumber', 'title', 'bullets', 'speakerNotes'],
            },
          },
        },
        required: ['title', 'subtitle', 'slides'],
      },
    },
    store: false,
  });

  const parsed = JSON.parse((interaction.output_text ?? '{}').trim()) as {
    title?: string;
    subtitle?: string;
    slides?: PresentationResult['slides'];
  };
  return {
    title: parsed.title || params.topic,
    subtitle: parsed.subtitle || `${params.brandName} Presentation`,
    author: params.author,
    brandName: params.brandName,
    slides: (parsed.slides || []).slice(0, count).map((s, idx) => ({
      ...s,
      slideNumber: idx + 1,
    })),
  };
}

export async function generateSpeechWithAi(
  ai: GoogleGenAI,
  params: {
    topic: string;
    occasion: string;
    audience: string;
    tone: string;
    durationMinutes: number;
    brandName: string;
    speakerName: string;
  },
): Promise<SpeechResult> {
  const targetWords = Math.round(Math.max(2, Math.min(20, params.durationMinutes)) * 130);
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      `Write a memorable, ready-to-deliver speech (~${targetWords} words for ${params.durationMinutes} minutes at ~130 words/min).`,
      `- Topic: ${params.topic}`,
      `- Occasion / Format: ${params.occasion}`,
      `- Audience: ${params.audience}`,
      `- Tone: ${params.tone}`,
      `- Speaker: ${params.speakerName} (${params.brandName})`,
      '',
      'Include natural stage/delivery markers like [PAUSE], [EMPHASIS], and [SLOW DOWN] inside fullScript so the speaker sounds confident and commanding.',
      'Open with a gripping hook, build clear emotional/logical structure, and finish with a memorable closing line or CTA.',
    ].join('\n'),
    system_instruction:
      'You are an award-winning speechwriter and executive communications coach.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          openingHook: { type: 'string' },
          fullScript: { type: 'string' },
          keyTakeaways: { type: 'array', items: { type: 'string' } },
          deliveryNotes: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'openingHook', 'fullScript', 'keyTakeaways', 'deliveryNotes'],
      },
    },
    store: false,
  });

  const parsed = JSON.parse((interaction.output_text ?? '{}').trim()) as {
    title?: string;
    openingHook?: string;
    fullScript?: string;
    keyTakeaways?: string[];
    deliveryNotes?: string[];
  };
  const script = parsed.fullScript || '';
  return {
    title: parsed.title || params.topic,
    occasion: params.occasion,
    audience: params.audience,
    durationMinutes: params.durationMinutes,
    estimatedWords: script.split(/\s+/).filter(Boolean).length,
    openingHook: parsed.openingHook || '',
    fullScript: script,
    keyTakeaways: parsed.keyTakeaways || [],
    deliveryNotes: parsed.deliveryNotes || [],
  };
}

// --- Real Binary Exporters (.xlsx, .docx, .pptx) ---
export function buildExcelWorkbookBuffer(
  dashboard: ExcelDashboardResult,
  rawRows: Array<Record<string, string | number>>,
): Buffer {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Executive Summary & KPIs
  const summaryAoA: Array<Array<string | number>> = [
    [dashboard.dashboardTitle],
    ['Generated by', 'RuffNeck Entertainment App'],
    ['Total Rows Analyzed', dashboard.totalRows],
    ['Columns Detected', dashboard.columns.join(', ')],
    [],
    ['EXECUTIVE SUMMARY'],
    [dashboard.executiveSummary],
    [],
    ['KEY PERFORMANCE INDICATORS'],
    ['Metric', 'Value', 'Analyst Note'],
    ...dashboard.kpis.map((k) => [k.label, k.value, k.note]),
    [],
    ['STRATEGIC RECOMMENDATIONS'],
    ...dashboard.recommendations.map((r, i) => [`${i + 1}`, r]),
  ];
  const summaryWs = XLSX.utils.aoa_to_sheet(summaryAoA);
  summaryWs['!cols'] = [{ wch: 28 }, { wch: 52 }, { wch: 44 }];
  XLSX.utils.book_append_sheet(wb, summaryWs, 'Executive Summary');

  // Sheet 2: Detailed Breakdown & Statistics
  const breakdownAoA: Array<Array<string | number>> = [
    ['NUMERIC COLUMN STATISTICS'],
    ['Column', 'Count', 'Sum', 'Average', 'Min', 'Max'],
    ...dashboard.stats.map((s) => [s.column, s.count, s.sum, s.avg, s.min, s.max]),
    [],
    ['CHART SERIES: ' + dashboard.chartData.title],
    [dashboard.chartData.xKey, dashboard.chartData.yKey],
    ...dashboard.chartData.points.map((p) => [p.label, p.value]),
    [],
    ['DETAILED ANALYST BREAKDOWN'],
    ['Section', 'Explanation'],
    ...dashboard.detailedBreakdown.map((b) => [b.heading, b.explanation]),
  ];
  const breakdownWs = XLSX.utils.aoa_to_sheet(breakdownAoA);
  breakdownWs['!cols'] = [{ wch: 28 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, breakdownWs, 'Detailed Breakdown');

  // Sheet 3: Category Distributions
  if (dashboard.categories.length > 0) {
    const catAoA: Array<Array<string | number>> = [['Column', 'Category', 'Row Count', 'Share %']];
    for (const c of dashboard.categories) {
      for (const v of c.topValues) {
        catAoA.push([c.column, v.label, v.count, v.sharePct]);
      }
    }
    const catWs = XLSX.utils.aoa_to_sheet(catAoA);
    catWs['!cols'] = [{ wch: 22 }, { wch: 34 }, { wch: 14 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, catWs, 'Category Share');
  }

  // Sheet 4: Source Data
  if (rawRows.length > 0) {
    const dataWs = XLSX.utils.json_to_sheet(rawRows);
    XLSX.utils.book_append_sheet(wb, dataWs, 'Source Data');
  }

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

export async function buildWordDocBuffer(docData: OfficeDocResult, brandName: string): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: brandName.toUpperCase(),
          bold: true,
          color: '1D4ED8',
          size: 20,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: docData.title,
          bold: true,
          color: '0B1E3A',
          size: 44,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 280 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: '00B4D8' },
      },
      children: [
        new TextRun({
          text: docData.subtitle || docData.documentType,
          italics: true,
          color: '525866',
          size: 24,
          font: 'Calibri',
        }),
      ],
    }),
  ];

  if (docData.executiveSummary) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 200, after: 100 },
        children: [new TextRun({ text: 'Executive Summary', bold: true, color: '0B1E3A', size: 28 })],
      }),
      new Paragraph({
        spacing: { after: 200, line: 300 },
        children: [new TextRun({ text: docData.executiveSummary, size: 22, color: '1F2937' })],
      }),
    );
  }

  for (const sec of docData.sections || []) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 220, after: 100 },
        children: [new TextRun({ text: sec.heading, bold: true, color: '0B1E3A', size: 28 })],
      }),
    );
    if (sec.body) {
      children.push(
        new Paragraph({
          spacing: { after: 120, line: 300 },
          children: [new TextRun({ text: sec.body, size: 22, color: '1F2937' })],
        }),
      );
    }
    for (const bullet of sec.bullets || []) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 80, line: 276 },
          children: [new TextRun({ text: bullet, size: 21, color: '334155' })],
        }),
      );
    }
  }

  if (docData.conclusion) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 100 },
        children: [new TextRun({ text: 'Conclusion & Next Steps', bold: true, color: '0B1E3A', size: 28 })],
      }),
      new Paragraph({
        spacing: { after: 200, line: 300 },
        children: [new TextRun({ text: docData.conclusion, size: 22, color: '1F2937' })],
      }),
    );
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 360 },
      children: [
        new TextRun({
          text: `${brandName} · ruffneck-entertainment.vercel.app · +234 803 380 7856`,
          color: '727988',
          size: 18,
        }),
      ],
    }),
  );

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });
  return Packer.toBuffer(doc);
}

export async function buildPptxDeckBuffer(deck: PresentationResult): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = deck.author || 'Zakariya Hassan';
  pptx.company = deck.brandName || 'RuffNeck Entertainment';
  pptx.title = deck.title;

  const NAVY = '0B1E3A';
  const CYAN = '00B4D8';
  const LIGHT = 'F8F9FB';
  const INK = '111827';
  const MUTED = '525866';

  // Cover Slide
  const cover = pptx.addSlide();
  cover.background = { color: NAVY };
  cover.addShape(pptx.ShapeType.rect, { x: 0.7, y: 1.3, w: 1.1, h: 0.08, fill: { color: CYAN } });
  cover.addText((deck.brandName || 'RUFFNECK ENTERTAINMENT').toUpperCase(), {
    x: 0.7, y: 1.55, w: 8.5, h: 0.4,
    fontSize: 13, bold: true, color: CYAN, fontFace: 'Calibri',
  });
  cover.addText(deck.title, {
    x: 0.7, y: 2.1, w: 8.6, h: 1.8,
    fontSize: 38, bold: true, color: 'FFFFFF', fontFace: 'Calibri',
  });
  cover.addText(deck.subtitle || '', {
    x: 0.7, y: 3.9, w: 8.0, h: 0.9,
    fontSize: 18, color: 'CBD5E1', fontFace: 'Calibri',
  });
  cover.addText(`${deck.author} · ruffneck-entertainment.vercel.app`, {
    x: 0.7, y: 4.95, w: 8.6, h: 0.35,
    fontSize: 12, color: '94A3B8', fontFace: 'Calibri',
  });

  // Content Slides
  for (const s of deck.slides) {
    const slide = pptx.addSlide();
    slide.background = { color: LIGHT };
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.1, fill: { color: NAVY } });
    slide.addText(`SLIDE ${s.slideNumber}`, {
      x: 0.7, y: 0.32, w: 2.5, h: 0.3,
      fontSize: 10, bold: true, color: '1D4ED8', fontFace: 'Calibri',
    });
    slide.addText(s.title, {
      x: 0.7, y: 0.62, w: 8.6, h: 0.65,
      fontSize: 26, bold: true, color: NAVY, fontFace: 'Calibri',
    });
    slide.addShape(pptx.ShapeType.rect, { x: 0.7, y: 1.32, w: 1.2, h: 0.04, fill: { color: CYAN } });

    const hasKpi = Boolean(s.kpiValue && s.kpiValue.trim());
    const bulletW = hasKpi ? 5.6 : 8.5;

    if (s.bullets?.length) {
      slide.addText(
        s.bullets.map((b) => ({ text: b, options: { bullet: true, breakLine: true } })),
        {
          x: 0.7, y: 1.65, w: bulletW, h: 3.3,
          fontSize: 16, color: INK, fontFace: 'Calibri', lineSpacingMultiple: 1.35,
        },
      );
    }

    if (hasKpi) {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 6.65, y: 1.8, w: 2.65, h: 1.9,
        fill: { color: NAVY }, rectRadius: 0.12,
      });
      slide.addText((s.kpiLabel || 'KEY METRIC').toUpperCase(), {
        x: 6.85, y: 2.08, w: 2.25, h: 0.4,
        fontSize: 10, bold: true, color: CYAN, align: 'center', fontFace: 'Calibri',
      });
      slide.addText(s.kpiValue || '', {
        x: 6.85, y: 2.5, w: 2.25, h: 0.9,
        fontSize: 28, bold: true, color: 'FFFFFF', align: 'center', fontFace: 'Calibri',
      });
    }

    slide.addText(`${deck.brandName} · ${s.slideNumber}`, {
      x: 0.7, y: 5.2, w: 8.6, h: 0.25,
      fontSize: 9, color: MUTED, fontFace: 'Calibri',
    });

    if (s.speakerNotes) {
      slide.addNotes(s.speakerNotes);
    }
  }

  // Closing CTA Slide
  const end = pptx.addSlide();
  end.background = { color: NAVY };
  end.addText('Thank You — Let’s Build Together', {
    x: 0.7, y: 1.95, w: 8.6, h: 1.0,
    fontSize: 34, bold: true, color: 'FFFFFF', fontFace: 'Calibri', align: 'center',
  });
  end.addText(
    'WhatsApp: +234 803 380 7856  |  ruffneckhassan@gmail.com\nruffneck-entertainment.vercel.app',
    {
      x: 0.7, y: 3.1, w: 8.6, h: 0.9,
      fontSize: 16, color: CYAN, fontFace: 'Calibri', align: 'center',
    },
  );

  const out = await pptx.write({ outputType: 'nodebuffer' });
  return Buffer.isBuffer(out) ? out : Buffer.from(out as ArrayBuffer);
}
