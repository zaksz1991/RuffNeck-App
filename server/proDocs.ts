import { GoogleGenAI } from '@google/genai';
import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { z } from 'zod';
import {
  PRO_DOC_STUDIO_BY_ID,
  type GeneratedProDocContent,
  type ProDocStudioId,
} from '../src/proDocsCatalog.ts';

const MODEL_NAME = 'gemini-helium';

const STUDIO_IDS = [
  'ats_cv',
  'cover_letter',
  'linkedin_az',
  'business_plan',
  'pitch_deck',
  'grant_proposal',
  'project_proposal',
  'sop_manual',
  'company_profile',
  'contract_nda',
  'marketing_playbook',
  'interview_bio',
] as const;

export const ProDocGenerateSchema = z.object({
  studioId: z.enum(STUDIO_IDS),
  templateId: z.string().min(1).max(60),
  tone: z.string().min(1).max(80).default('Executive & Authoritative'),
  region: z.string().min(1).max(100).default('Nigeria & West Africa'),
  currency: z.string().min(1).max(20).default('NGN (₦)'),
  depth: z.enum(['concise', 'standard', 'comprehensive']).default('comprehensive'),
  subject: z.string().trim().min(2).max(240),
  context: z.string().trim().min(10).max(6000),
  goals: z.string().trim().max(2500).optional().default(''),
  selectedSuggestions: z.array(z.string().max(160)).max(12).optional().default([]),
});

export const ProDocExportDocxSchema = z.object({
  title: z.string().min(1).max(200),
  subtitle: z.string().max(260).optional().default(''),
  summary: z.string().max(4000).optional().default(''),
  scoreLabel: z.string().max(60).optional().default('Readiness Score'),
  scoreValue: z.number().min(0).max(100).optional().default(90),
  keywords: z.array(z.string().max(80)).max(40).optional().default([]),
  sections: z
    .array(
      z.object({
        heading: z.string().min(1).max(200),
        body: z.string().max(8000).optional().default(''),
        bullets: z.array(z.string().max(1200)).max(40).optional().default([]),
        table: z
          .object({
            headers: z.array(z.string().max(120)).max(8),
            rows: z.array(z.array(z.string().max(400)).max(8)).max(25),
          })
          .optional(),
      }),
    )
    .max(24),
  recommendations: z.array(z.string().max(600)).max(20).optional().default([]),
  nextSteps: z.array(z.string().max(600)).max(20).optional().default([]),
  includeBrandFooter: z.boolean().optional().default(true),
});

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please verify your API key in Settings → Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getStudioSpecificGuidance(studioId: ProDocStudioId): string {
  switch (studioId) {
    case 'ats_cv':
      return `Generate a complete, ATS-certified, single-column CV/Resume with clear standard section headings: Professional Summary, Core Competencies & Technical Skills (with exact keywords from the target job), Professional Experience (strong action verbs + quantified impact), Education & Certifications, Selected Projects/Achievements, and Additional Details (Languages/Availability). Also provide an ATS keyword audit inside recommendations and 10–18 exact target keywords.`;
    case 'cover_letter':
      return `Generate a tailored, persuasive cover letter structured into: Header & Salutation, Strong Opening Hook, Alignment & Proof of Impact (quantified wins mapped to the role), Cultural Fit & 90-Day Value Plan, and Confident Closing & Sign-Off. Also include a short email subject line + outreach version section.`;
    case 'linkedin_az':
      return `Generate a COMPLETE A-to-Z LinkedIn Optimization dossier covering: (A) 3 High-Converting Headline Formulas (max 220 chars each), (B) SEO-Rich About/Summary (first-person narrative + specialties + CTA), (C) Experience Section Rewrites with quantified bullets, (D) Top 20 Searchable Skills & Featured Pins Strategy, (E) Profile Photo, Banner Copy & Visual Direction, (F) Custom URL, Open-to-Work & Creator Mode Settings, (G) 30-Day Content Calendar (table with Week, Pillar, Hook/Topic, Format, CTA), (H) Recruiter & Inbound Client DM Scripts, and (I) A–Z Profile Checklist.`;
    case 'business_plan':
      return `Generate a detailed, descriptive, investor- and bank-ready Business Plan with ALL 12 sections: 1. Executive Summary, 2. Company Description & Legal Structure, 3. Problem Statement & Unique Value Proposition, 4. Market Analysis & Target Segments (include TAM/SAM/SOM table), 5. Competitive Landscape Matrix (table), 6. Products/Services & Revenue Model, 7. Operations, Technology & Staffing Plan, 8. Marketing, Sales & Distribution Strategy, 9. Risk Register & Mitigation Matrix (table), 10. 3-Year Financial Projections (table showing Year 1, Year 2, Year 3 Revenue, COGS, OpEx, Net Profit, Cash Flow & Break-Even assumptions clearly marked as illustrative projections if user omitted exact numbers), 11. Funding Request & Use of Funds (table), and 12. 12-Month Implementation Roadmap.`;
    case 'pitch_deck':
      return `Generate a complete 12-slide investor pitch deck script (Problem, Solution, Why Now, Market Size, Product, Business Model, Traction, Go-To-Market, Competition, Team, Financials/Table, The Ask & Milestones), plus a 1-Page Executive Teaser and Top 5 Investor Q&A answers.`;
    case 'grant_proposal':
      return `Generate a funding-ready Grant / Donor Proposal covering: Executive Summary, Problem Statement & Evidence Context, Project Goal & SMART Objectives, Theory of Change & Beneficiaries, Activities & Results Logframe (table: Output, Indicator, Target, Means of Verification), Monitoring & Evaluation Plan, Sustainability & Risk Mitigation, Itemized Budget Summary (table), and Organization Capacity.`;
    case 'project_proposal':
      return `Generate a commercial client proposal covering: Executive Summary, Client Challenges & Goals, Proposed Solution & Scope of Work, Deliverables & Timeline Matrix (table), Out-of-Scope Boundaries, Tiered Investment Options (table: Starter / Growth / Enterprise), Payment Terms & Warranty, Why Choose Us, and Acceptance & Sign-Off Block.`;
    case 'sop_manual':
      return `Generate a ready-to-use Standard Operating Procedure covering: Purpose & Scope, Document Control Header, Roles & Responsibilities RACI Table, Required Tools & Templates, Step-by-Step Procedure (numbered, concrete actions with time limits), Quality Standards & Checklist, Escalation Matrix (table), KPIs & Review Cadence.`;
    case 'company_profile':
      return `Generate an authoritative Corporate Company Profile covering: Cover Overview, About Us & Story, Vision/Mission/Core Values, Core Services & Solutions Portfolio (table), Differentiators & Client Delivery Process, Sectors & Regions Served, Compliance & Credentials, Leadership Highlight, and Contact & Partnership Call-to-Action.`;
    case 'contract_nda':
      return `Generate a structured, plain-English legal agreement draft template clearly marked at the top: "TEMPLATE DRAFT — Review with a licensed legal practitioner before signing." Cover: Parties & Recitals, Scope/Confidential Information Definition, Term & Payment Milestones (table where relevant), Intellectual Property & Ownership, Confidentiality & Data Protection, Revisions/Change Control, Liability/Indemnity Basics, Termination & Dispute Resolution, Governing Law, and Signature Blocks.`;
    case 'marketing_playbook':
      return `Generate a 90-Day Marketing, Launch & Sales Playbook covering: Executive Goal & Positioning, Ideal Customer Personas (table: Segment, Pain, Trigger, Channel), Core Offer & Messaging Pillars, Omnichannel Distribution Mix, 4-Week Execution Calendar (table), Ad Copy Hooks & WhatsApp/Email Follow-Up Scripts, Conversion Funnel & KPIs (table), and Budget Allocation.`;
    case 'interview_bio':
      return `Generate a complete Career Confidence & Personal Brand Pack covering: 10 High-Probability Interview Questions with STAR-formatted model answers (including behavioral, technical, and tough questions), Questions to Ask the Interviewer, 30-Second & 60-Second Elevator Pitches, Salary Negotiation Script, Press/Speaker Bios (50-word, 150-word, 300-word), and First 90-Day Impact Plan.`;
  }
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    subtitle: { type: 'string' },
    summary: { type: 'string' },
    scoreLabel: { type: 'string' },
    scoreValue: { type: 'integer' },
    keywords: { type: 'array', items: { type: 'string' } },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          body: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
          table: {
            type: 'object',
            properties: {
              headers: { type: 'array', items: { type: 'string' } },
              rows: {
                type: 'array',
                items: { type: 'array', items: { type: 'string' } },
              },
            },
            required: ['headers', 'rows'],
          },
        },
        required: ['heading', 'body', 'bullets'],
      },
    },
    recommendations: { type: 'array', items: { type: 'string' } },
    nextSteps: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'title',
    'subtitle',
    'summary',
    'scoreLabel',
    'scoreValue',
    'keywords',
    'sections',
    'recommendations',
    'nextSteps',
  ],
};

export async function generateProDocument(
  rawInput: z.infer<typeof ProDocGenerateSchema>,
): Promise<GeneratedProDocContent> {
  const studio = PRO_DOC_STUDIO_BY_ID[rawInput.studioId];
  const template =
    studio.templates.find((t) => t.id === rawInput.templateId) || studio.templates[0];
  const depthInstruction =
    rawInput.depth === 'concise'
      ? 'Keep it crisp and focused (5–7 well-crafted sections).'
      : rawInput.depth === 'standard'
        ? 'Deliver thorough, practical commercial detail (7–9 rich sections).'
        : 'Deliver maximum commercial-grade depth and completeness (9–13 richly detailed sections with substantive prose, crisp action bullets, and clear data/projection tables where useful).';

  const systemInstruction = `You are a world-class senior management consultant, executive career strategist, ATS recruiting specialist, and corporate writer.
Your output MUST be strictly tailored to the user's unique details — never generic filler.
Rules:
1. Never invent false personal credentials, fake phone numbers, fake registration numbers, or fake past clients; if a specific metric/date/address wasn't supplied, use a clear bracketed placeholder like [Insert Metric] or clearly mark financial estimates as "Illustrative Estimate".
2. Use clean, direct, publication-ready business prose adapted for the requested region (${rawInput.region}), currency (${rawInput.currency}), and tone (${rawInput.tone}).
3. Every section must have meaningful body prose AND/OR crisp bullet points. Use structured tables (2–6 columns, concise cells) where comparisons, budgets, 3-year projections, schedules, RACI, or calendars add high value.
4. Give an honest, calibrated scoreValue between 72 and 98 reflecting how strong the tailored output is given the information supplied, plus concrete recommendations for what extra user info would make it even stronger.
5. Do not output markdown asterisks or raw # headers inside JSON string fields; keep prose clean.`;

  const prompt = `Create a commercial-grade document using the studio below:

Studio: ${studio.title}
Template Style: ${template.label} — ${template.description}
Tone: ${rawInput.tone}
Target Region / Market: ${rawInput.region}
Currency: ${rawInput.currency}
Depth: ${depthInstruction}

Studio Requirements:
${getStudioSpecificGuidance(rawInput.studioId)}

User's Unique Information:
- Subject / Name / Title: ${rawInput.subject}
- Core Background & Details: ${rawInput.context}
- Target Goal / Requirements / Audience: ${rawInput.goals || 'Make it immediately ready for professional commercial use.'}
${rawInput.selectedSuggestions.length > 0 ? `- Must-Include Recommendations: ${rawInput.selectedSuggestions.join('; ')}` : ''}

Return strictly valid JSON matching the requested schema. Set scoreLabel to "${studio.scoreLabel}".`;

  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    input: prompt,
    system_instruction: systemInstruction,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: RESPONSE_SCHEMA,
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The AI model returned an empty response. Please try generating again.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const start = rawText.indexOf('{');
    const end = rawText.lastIndexOf('}');
    if (start >= 0 && end > start) {
      parsed = JSON.parse(rawText.slice(start, end + 1));
    } else {
      throw new Error('Could not parse structured document output. Please try again.');
    }
  }

  const obj = parsed as Partial<GeneratedProDocContent>;
  const safeSections = Array.isArray(obj.sections)
    ? obj.sections
        .filter((s) => s && typeof s.heading === 'string' && s.heading.trim())
        .slice(0, 20)
        .map((s) => ({
          heading: String(s.heading).slice(0, 200),
          body: typeof s.body === 'string' ? s.body.slice(0, 8000) : '',
          bullets: Array.isArray(s.bullets)
            ? s.bullets.map((b) => String(b).slice(0, 1200)).slice(0, 35)
            : [],
          ...(s.table &&
          Array.isArray(s.table.headers) &&
          s.table.headers.length > 0 &&
          Array.isArray(s.table.rows)
            ? {
                table: {
                  headers: s.table.headers.map((h) => String(h).slice(0, 120)).slice(0, 8),
                  rows: s.table.rows
                    .filter((r) => Array.isArray(r))
                    .map((r) => r.map((c) => String(c).slice(0, 400)).slice(0, 8))
                    .slice(0, 25),
                },
              }
            : {}),
        }))
    : [];

  if (safeSections.length === 0) {
    throw new Error('Generated document had no sections. Please add more detail and retry.');
  }

  return {
    title: String(obj.title || rawInput.subject).slice(0, 200),
    subtitle: String(obj.subtitle || `${studio.shortTitle} · ${template.label}`).slice(0, 260),
    summary: String(obj.summary || '').slice(0, 4000),
    scoreLabel: String(obj.scoreLabel || studio.scoreLabel).slice(0, 60),
    scoreValue: Math.max(50, Math.min(100, Math.round(Number(obj.scoreValue || 90)))),
    keywords: Array.isArray(obj.keywords)
      ? obj.keywords.map((k) => String(k).slice(0, 80)).slice(0, 30)
      : [],
    sections: safeSections,
    recommendations: Array.isArray(obj.recommendations)
      ? obj.recommendations.map((r) => String(r).slice(0, 600)).slice(0, 15)
      : [],
    nextSteps: Array.isArray(obj.nextSteps)
      ? obj.nextSteps.map((s) => String(s).slice(0, 600)).slice(0, 15)
      : [],
  };
}

export async function buildProDocxBuffer(
  data: z.infer<typeof ProDocExportDocxSchema>,
): Promise<Buffer> {
  const children: Array<Paragraph | Table> = [];

  children.push(
    new Paragraph({
      text: data.title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    }),
  );

  if (data.subtitle) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: data.subtitle, italics: true, color: '475569', size: 22 })],
        spacing: { after: 200 },
      }),
    );
  }

  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `${data.scoreLabel}: ${Math.round(data.scoreValue)}/100`,
          bold: true,
          color: '1D4ED8',
          size: 20,
        }),
      ],
      spacing: { after: 180 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 8, color: 'CBD5E1' },
      },
    }),
  );

  if (data.summary) {
    children.push(
      new Paragraph({
        text: 'Executive Overview',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 200, after: 100 },
      }),
    );
    children.push(
      new Paragraph({
        text: data.summary,
        spacing: { after: 160 },
      }),
    );
  }

  if (data.keywords.length > 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: 'Key Terms & Keywords: ', bold: true }),
          new TextRun({ text: data.keywords.join(' · '), color: '334155' }),
        ],
        spacing: { after: 180 },
      }),
    );
  }

  for (const sec of data.sections) {
    children.push(
      new Paragraph({
        text: sec.heading,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 100 },
      }),
    );
    if (sec.body) {
      for (const para of sec.body.split(/\n{2,}/).filter(Boolean)) {
        children.push(new Paragraph({ text: para.trim(), spacing: { after: 120 } }));
      }
    }
    for (const b of sec.bullets) {
      children.push(
        new Paragraph({
          text: b,
          bullet: { level: 0 },
          spacing: { after: 60 },
        }),
      );
    }
    if (sec.table && sec.table.headers.length > 0) {
      const colCount = sec.table.headers.length;
      const cellWidth = Math.floor(100 / colCount);
      const tableRows: TableRow[] = [
        new TableRow({
          children: sec.table.headers.map(
            (h) =>
              new TableCell({
                width: { size: cellWidth, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: '0F172A' },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 18 })],
                  }),
                ],
              }),
          ),
        }),
      ];
      for (const row of sec.table.rows) {
        tableRows.push(
          new TableRow({
            children: Array.from({ length: colCount }, (_, idx) => {
              const cellText = row[idx] ?? '';
              return new TableCell({
                width: { size: cellWidth, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: cellText, size: 18 })],
                  }),
                ],
              });
            }),
          }),
        );
      }
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: tableRows,
        }),
      );
      children.push(new Paragraph({ text: '', spacing: { after: 120 } }));
    }
  }

  if (data.recommendations.length > 0) {
    children.push(
      new Paragraph({
        text: 'Expert Recommendations & Upgrade Tips',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 100 },
      }),
    );
    for (const r of data.recommendations) {
      children.push(new Paragraph({ text: r, bullet: { level: 0 }, spacing: { after: 60 } }));
    }
  }

  if (data.nextSteps.length > 0) {
    children.push(
      new Paragraph({
        text: 'Next-Step Action Checklist',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 100 },
      }),
    );
    for (const s of data.nextSteps) {
      children.push(new Paragraph({ text: `☐ ${s}`, spacing: { after: 60 } }));
    }
  }

  if (data.includeBrandFooter) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'Prepared with RuffNeck Entertainment App · https://ruffneck-entertainment.vercel.app',
            italics: true,
            color: '64748B',
            size: 16,
          }),
        ],
        spacing: { before: 300 },
      }),
    );
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}
