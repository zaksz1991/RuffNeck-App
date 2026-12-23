import type { Request, Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';

const MODEL_NAME = 'gemini-helium';

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/m4a',
  'audio/ogg',
  'audio/webm',
]);
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

const ALLOWED_ALL_MIMES = new Set([
  ...ALLOWED_IMAGE_MIMES,
  ...ALLOWED_AUDIO_MIMES,
  ...ALLOWED_VIDEO_MIMES,
]);

export const intelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 18 * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    if (!ALLOWED_ALL_MIMES.has(mime)) {
      cb(
        new Error(
          'Unsupported file type. Upload carousel images (PNG/JPG/WEBP), audio (MP3/WAV/M4A/OGG/WEBM), or short video (MP4/WEBM/MOV).',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

const IntelSearchSchema = z.object({
  query: z.string().trim().min(2).max(220),
  setting: z.enum(['All', 'Rural', 'Local', 'Suburban', 'Urban']).default('All'),
  audienceType: z
    .enum(['All', 'Individuals', 'Groups & Cooperatives', 'Organizations & NGOs', 'Businesses & SMEs'])
    .default('All'),
  channelFocus: z
    .enum([
      'All Channels',
      'Search Engines & Websites',
      'Social Posts & Comments',
      'Carousels & Threads',
      'Audio / Podcasts / Voice',
      'Video / Reels / YouTube',
    ])
    .default('All Channels'),
  region: z.string().trim().max(120).optional(),
  count: z.number().int().min(3).max(10).optional(),
});

const ALLOWED_SETTINGS = new Set(['Rural', 'Local', 'Suburban', 'Urban']);
const ALLOWED_AUDIENCES = new Set([
  'Individuals',
  'Groups & Cooperatives',
  'Organizations & NGOs',
  'Businesses & SMEs',
]);
const ALLOWED_MEDIA_TYPES = new Set([
  'Website / Article',
  'Search Query',
  'Social Post / Comment',
  'Carousel / Thread',
  'Audio / Podcast',
  'Video / Reel',
]);
const ALLOWED_URGENCY = new Set(['Critical', 'High', 'Emerging']);

function safePublicUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 400);
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return '';
    }
    return u.toString().slice(0, 400);
  } catch {
    return '';
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractSources(steps: unknown): Array<{ url: string; title: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title: string }> = [];
  if (!Array.isArray(steps)) return sources;
  for (const step of steps) {
    if (
      step &&
      typeof step === 'object' &&
      (step as { type?: string }).type === 'model_output' &&
      Array.isArray((step as { content?: unknown[] }).content)
    ) {
      for (const block of (step as { content: unknown[] }).content) {
        if (
          block &&
          typeof block === 'object' &&
          (block as { type?: string }).type === 'text' &&
          Array.isArray((block as { annotations?: unknown[] }).annotations)
        ) {
          for (const ann of (block as { annotations: unknown[] }).annotations) {
            if (ann && typeof ann === 'object') {
              const a = ann as { type?: string; url?: string; title?: string };
              const cleanUrl = safePublicUrl(a.url);
              if (a.type === 'url_citation' && cleanUrl && !seen.has(cleanUrl)) {
                seen.add(cleanUrl);
                sources.push({
                  url: cleanUrl,
                  title: (a.title || cleanUrl).slice(0, 140),
                });
              }
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 12);
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Model response did not contain a valid JSON object.');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
}

function clampText(val: unknown, maxLen: number, fallback = ''): string {
  return typeof val === 'string' && val.trim() ? val.trim().slice(0, maxLen) : fallback;
}

const RUFFNECK_CONTEXT = [
  'RuffNeck Entertainment Services & Flyers:',
  '- Customer Support & Virtual Assistance (inbox, WhatsApp/chat support, admin, scheduling, CX)',
  '- IT Support & Physical Services (computer setup, office IT, repairs, in-person tech & team training)',
  '- AI Automation & Business Solutions (workflows, chatbots, BI dashboards, data science & analysis)',
  '- AI Literacy Training (workshops for students, staff, SMEs, NGOs, communities)',
  '- Web & App Development (websites, portals, e-commerce, custom tools)',
  '- Brand & Graphic Design (logos, flyers, carousels, stationery, promo kits)',
  '- Career & CV Packages (CV Review N5k, ATS CV N10k, CV+Cover Letter N15k, Full+LinkedIn N25k)',
  '- Digital Marketing, SEO, AEO & Creative Media (ads, reels, promo videos, eBooks)',
  '- Airtime-to-Cash & Nigerian Data Bundles (MTN, Airtel, Glo, 9mobile)',
  'RuffNeck Entertainment 8 Platforms:',
  '- RuffNeck Prospector (B2B prospecting & outreach)',
  '- RuffNeck Exchange (digital marketplace)',
  '- RuffNeck Connect (networking, mentors & partnerships)',
  '- RuffNeck Social Hub (community & discussions)',
  '- RuffNeck LMS (online learning & digital skills)',
  '- CALLORIA (3D contact-centre career simulation)',
  '- Kano Run (3D driving game)',
  '- Kano Keke (interactive Kano keke game)',
].join('\n');

function normalizeInsights(rawList: unknown, defaultSetting: string, defaultAudience: string) {
  if (!Array.isArray(rawList)) return [];
  const results = [];
  for (const item of rawList.slice(0, 12)) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const title = clampText(o.title, 140);
    const problemSummary = clampText(o.problemSummary, 600);
    if (!title && !problemSummary) continue;

    const rawSetting = clampText(o.setting, 30);
    const setting = ALLOWED_SETTINGS.has(rawSetting)
      ? rawSetting
      : ALLOWED_SETTINGS.has(defaultSetting)
        ? defaultSetting
        : 'Urban';

    const rawAud = clampText(o.audienceType, 40);
    const audienceType = ALLOWED_AUDIENCES.has(rawAud)
      ? rawAud
      : ALLOWED_AUDIENCES.has(defaultAudience)
        ? defaultAudience
        : 'Businesses & SMEs';

    const rawMedia = clampText(o.mediaType, 40);
    const mediaType = ALLOWED_MEDIA_TYPES.has(rawMedia) ? rawMedia : 'Website / Article';

    const rawUrg = clampText(o.urgency, 20);
    const urgency = ALLOWED_URGENCY.has(rawUrg) ? rawUrg : 'High';

    results.push({
      title: title || problemSummary.slice(0, 100),
      problemSummary: problemSummary || title,
      quoteSnippet: clampText(o.quoteSnippet, 400),
      setting,
      audienceType,
      sourceChannel: clampText(o.sourceChannel, 60, 'Web Search'),
      mediaType,
      sourceUrl: safePublicUrl(o.sourceUrl),
      location: clampText(o.location, 100, 'Nigeria / Global'),
      urgency,
      productOrServiceIdea: clampText(o.productOrServiceIdea, 450),
      matchedOffering: clampText(o.matchedOffering, 120, 'Digital Solutions & Consulting'),
      actionPlan: clampText(o.actionPlan, 600),
      suggestedOutreach: clampText(o.suggestedOutreach, 500),
      priceEstimate: clampText(o.priceEstimate, 80, 'Custom quote'),
    });
  }
  return results;
}

function handleIntelError(err: unknown, res: Response, label: string) {
  console.error(`Error in ${label}:`, err);
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY is not configured')) {
    res.status(503).json({ error: 'AI service key is not configured. Check Settings > Secrets.' });
    return;
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    res.status(429).json({ error: 'AI rate limit reached. Please wait a moment and try again.' });
    return;
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    res.status(403).json({ error: 'Please verify your API key in Settings > Secrets.' });
    return;
  }
  res.status(500).json({ error: 'Could not complete market analysis right now. Please try again.' });
}

export async function handleIntelSearch(req: Request, res: Response): Promise<void> {
  const parsed = IntelSearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid search topic (2–220 characters).' });
    return;
  }
  const { query, setting, audienceType, channelFocus, region, count = 6 } = parsed.data;
  const targetRegion = region && region.trim() ? region.trim() : 'Nigeria (Kano, Lagos, Abuja & rural/suburban areas) & Africa';

  const channelGuidance =
    channelFocus === 'Search Engines & Websites'
      ? 'Focus on search engine demand, Google Trends style topics, blogs, news sites, directories, and business portals.'
      : channelFocus === 'Social Posts & Comments'
        ? 'Focus on public social media posts, comment sections, Nairaland threads, Reddit, Quora, Facebook groups, LinkedIn, and X discussions.'
        : channelFocus === 'Carousels & Threads'
          ? 'Focus on educational threads, LinkedIn/Instagram carousels, how-to breakdowns, and audience comment pain points underneath them.'
          : channelFocus === 'Audio / Podcasts / Voice'
            ? 'Focus on podcast episodes, radio/audio talk shows, Twitter/X Spaces summaries, and voice-driven audience questions.'
            : channelFocus === 'Video / Reels / YouTube'
              ? 'Focus on YouTube tutorials, comments, TikTok/Reels trends, explainer videos, and viewer questions asking for solutions.'
              : 'Search broadly across websites, forums, Nairaland, Reddit, Quora, LinkedIn, X, Facebook, YouTube, podcasts, carousels, and news.';

  const prompt = [
    `Research real, verified public demand, pain points, complaints, and product/service requests related to: "${query}".`,
    `Target region: ${targetRegion}.`,
    `Geographic setting focus: ${setting === 'All' ? 'Mix of Rural, Local, Suburban, and Urban needs' : setting}.`,
    `Audience segment focus: ${audienceType === 'All' ? 'Mix of Individuals, Groups & Cooperatives, Organizations & NGOs, and Businesses & SMEs' : audienceType}.`,
    channelGuidance,
    '',
    'Match each real need to the best RuffNeck Entertainment service or platform from this catalog:',
    RUFFNECK_CONTEXT,
    '',
    'CRITICAL: Only cite real public pages/posts/videos/discussions found in Google Search. Never invent URLs or pretend a quote came from a source you did not find.',
    `Return ONLY valid JSON with up to ${count} structured market insights:`,
    '{',
    '  "marketSummary": "2-3 sentence synthesis of what people need most right now across settings.",',
    '  "insights": [',
    '    {',
    '      "title": "Short headline describing the real need",',
    '      "problemSummary": "1-2 sentences describing the problem people/groups/businesses face",',
    '      "quoteSnippet": "Short grounded paraphrase/excerpt from the public source",',
    '      "setting": "Rural | Local | Suburban | Urban",',
    '      "audienceType": "Individuals | Groups & Cooperatives | Organizations & NGOs | Businesses & SMEs",',
    '      "sourceChannel": "Google Search | Nairaland | Reddit | LinkedIn | X | Facebook | YouTube | Podcast | Blog | News",',
    '      "mediaType": "Website / Article | Search Query | Social Post / Comment | Carousel / Thread | Audio / Podcast | Video / Reel",',
    '      "sourceUrl": "Exact verified URL from search results or empty string",',
    '      "location": "Specific city/state/rural area or Nigeria/Global",',
    '      "urgency": "Critical | High | Emerging",',
    '      "productOrServiceIdea": "Concrete service, digital product, training, or bundle to sell to solve it",',
    '      "matchedOffering": "Exact RuffNeck service or platform name",',
    '      "actionPlan": "Clear 2-3 step delivery plan (offline + online where relevant)",',
    '      "suggestedOutreach": "Short friendly WhatsApp/social reply pitch ready to send",',
    '      "priceEstimate": "Suggested NGN or USD starter price range"',
    '    }',
    '  ]',
    '}',
  ].join('\n');

  try {
    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      tools: [{ type: 'google_search' }],
      system_instruction:
        'You are a world-class market intelligence analyst covering urban, suburban, local, and rural African and global markets. Ground every insight in real Google Search results. Never fabricate URLs. Return strict JSON only.',
      store: false,
    });

    const sources = extractSources(interaction.steps);
    const jsonObj = extractJsonObject(interaction.output_text ?? '');
    const insights = normalizeInsights(jsonObj.insights, setting, audienceType);

    res.json({
      marketSummary: clampText(jsonObj.marketSummary, 800),
      insights,
      sources,
    });
  } catch (err) {
    handleIntelError(err, res, '/api/ai/intel/search');
  }
}

export async function handleIntelAnalyzeInput(req: Request, res: Response): Promise<void> {
  const body = (req.body || {}) as Record<string, string | undefined>;
  const pastedText = (body.text || '').trim().slice(0, 12000);
  const sourceChannel = (body.sourceChannel || 'Social Post / Comment').trim().slice(0, 60);
  const sourceUrl = safePublicUrl(body.sourceUrl || '');
  const settingHint = (body.setting || 'All').trim();
  const audienceHint = (body.audienceType || 'All').trim();
  const mediaHint = (body.mediaType || '').trim();
  const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];

  if (!pastedText && files.length === 0) {
    res.status(400).json({
      error: 'Paste text/comments/transcript OR upload a carousel image, audio clip, or short video to analyze.',
    });
    return;
  }

  const prompt = [
    'Analyze the provided source material (text, social comments, carousel slide images, audio clip, or video clip) to extract real unmet needs, questions, complaints, and commercial opportunities.',
    `Source channel: ${sourceChannel}`,
    sourceUrl ? `Reference URL: ${sourceUrl}` : '',
    `Setting hint: ${settingHint}`,
    `Audience hint: ${audienceHint}`,
    mediaHint ? `Media type hint: ${mediaHint}` : '',
    pastedText ? `\nPasted content / comments / transcript:\n${pastedText}` : '',
    '',
    'Map every real need directly to RuffNeck Entertainment services, flyers, or platforms:',
    RUFFNECK_CONTEXT,
    '',
    'Return ONLY valid JSON matching:',
    '{',
    '  "transcriptOrSummary": "Concise summary (or key spoken/slide highlights for audio, video, or carousel images)",',
    '  "insights": [',
    '    {',
    '      "title": "Specific user/market need headline",',
    '      "problemSummary": "Exact pain point expressed or visible",',
    '      "quoteSnippet": "Short direct phrase/highlight from the input",',
    '      "setting": "Rural | Local | Suburban | Urban",',
    '      "audienceType": "Individuals | Groups & Cooperatives | Organizations & NGOs | Businesses & SMEs",',
    '      "sourceChannel": "Label matching the source",',
    '      "mediaType": "Website / Article | Search Query | Social Post / Comment | Carousel / Thread | Audio / Podcast | Video / Reel",',
    `      "sourceUrl": "${sourceUrl}",`,
    '      "location": "Mentioned location or General / Nigeria",',
    '      "urgency": "Critical | High | Emerging",',
    '      "productOrServiceIdea": "Concrete service, digital product, course, or bundle RuffNeck can offer",',
    '      "matchedOffering": "Exact RuffNeck service or platform",',
    '      "actionPlan": "Step-by-step execution plan to solve this problem",',
    '      "suggestedOutreach": "Ready-to-send helpful reply/DM/WhatsApp message",',
    '      "priceEstimate": "Suggested NGN or USD starter price"',
    '    }',
    '  ]',
    '}',
  ]
    .filter(Boolean)
    .join('\n');

  const inputBlocks: Array<Record<string, unknown>> = [];
  for (const file of files.slice(0, 4)) {
    const mime = (file.mimetype || '').toLowerCase();
    const b64 = file.buffer.toString('base64');
    if (ALLOWED_IMAGE_MIMES.has(mime)) {
      inputBlocks.push({ type: 'image', mime_type: mime, data: b64 });
    } else if (ALLOWED_AUDIO_MIMES.has(mime)) {
      inputBlocks.push({ type: 'audio', mime_type: mime, data: b64 });
    } else if (ALLOWED_VIDEO_MIMES.has(mime)) {
      inputBlocks.push({ type: 'video', mime_type: mime, data: b64 });
    }
  }
  inputBlocks.push({ type: 'text', text: prompt });

  try {
    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: inputBlocks as never,
      system_instruction:
        'You are a multimodal customer-research and product-strategy expert. Extract genuine problems, buying signals, and actionable service/product solutions from posts, comments, carousels, audio, and video. Return strict JSON only.',
      store: false,
    });

    const jsonObj = extractJsonObject(interaction.output_text ?? '');
    const insights = normalizeInsights(jsonObj.insights, settingHint, audienceHint);

    res.json({
      transcriptOrSummary: clampText(jsonObj.transcriptOrSummary, 1200),
      insights,
      analyzedFiles: files.map((f) => ({ name: f.originalname.slice(0, 120), type: f.mimetype })),
    });
  } catch (err) {
    handleIntelError(err, res, '/api/ai/intel/analyze-input');
  }
}
