import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { ZipArchive } from 'archiver';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  createPkcePair,
  getRedirectUri,
  getSocialConnections,
  isAllowedRequestOrigin,
  isProviderConfigured,
  removeSocialConnection,
  renderOAuthCallbackHtml,
  saveSocialConnection,
  type OAuthSocialProvider,
  type StoredSocialConnection,
} from './server/oauthHelpers.ts';
import {
  createPromoVideoFromFlyer,
  getClipFilePath,
  getJobDir,
  getVideoJob,
  listVideoJobs,
  processVideoClippingJob,
  uploadClipToYouTube,
} from './server/videoEngine.ts';
import {
  buildExcelDashboardWithAi,
  buildExcelWorkbookBuffer,
  buildPptxDeckBuffer,
  buildWordDocBuffer,
  extractWordTextFromBuffer,
  generatePresentationWithAi,
  generateSpeechWithAi,
  generateWordDocWithAi,
  parseSpreadsheetBuffer,
  type ExcelDashboardResult,
  type OfficeDocResult,
  type PresentationResult,
} from './server/officeEngine.ts';
import { createRateLimiter, requireAuth } from './server/security.ts';
import { runDeepAnalytics } from './server/analyticsEngine.ts';
import {
  renderDynamicSitemap,
  renderPlatformPage,
  renderPrivacyPage,
  renderServicePage,
  renderTermsPage,
} from './server/seoPages.ts';
import {
  handleIntelAnalyzeInput,
  handleIntelSearch,
  intelUpload,
} from './server/intelligence.ts';
import {
  AirtimeOrderPrepareSchema,
  AirtimeQuoteSchema,
  buildServerAirtimeOrder,
  DataOrderPurchaseSchema,
  isVtpassConfigured,
  resolveNigerianBankAccount,
  vendDataViaVtpass,
  VerifyBankSchema,
} from './server/telecom.ts';
import { calculateAirtimeCashQuote } from './src/telecomCatalog.ts';
import {
  EssentialPrepareSchema,
  EssentialVerifySchema,
  prepareOrVendEssentialOrder,
  verifyEssentialCustomerRef,
} from './server/essentials.ts';
import {
  ProDocExportDocxSchema,
  ProDocGenerateSchema,
  buildProDocxBuffer,
  generateProDocument,
} from './server/proDocs.ts';
import {
  InitializePaymentSchema,
  SendEmailSchema,
  SendWhatsAppSchema,
  getIntegrationsStatus,
  initializePaystackCheckout,
  sendEmailViaResend,
  sendWhatsAppCloudMessage,
} from './server/integrations.ts';
import {
  cancelScheduledJob,
  enqueueScheduledJob,
  listScheduledJobsForUser,
  startBackgroundScheduler,
} from './server/scheduler.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
// CRITICAL: Nginx terminates TLS and forwards X-Forwarded-Proto: https.
app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));
app.use(cookieParser());
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  partitioned: true,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  partitioned: true,
  path: '/auth/callback',
};

async function ensureFreshAccessToken(
  sid: string | undefined,
  conn: StoredSocialConnection,
): Promise<string> {
  const needsRefresh = conn.expiresAt > 0 && conn.expiresAt - Date.now() < 60_000;
  if (!needsRefresh || !conn.refreshToken || !sid) return conn.accessToken;

  try {
    if (conn.provider === 'youtube') {
      const resp = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: conn.refreshToken,
          client_id: process.env['YOUTUBE_CLIENT_ID'] || '',
          client_secret: process.env['YOUTUBE_CLIENT_SECRET'] || '',
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        access_token?: string;
        expires_in?: number;
      };
      if (resp.ok && data.access_token) {
        saveSocialConnection(sid, {
          ...conn,
          accessToken: data.access_token,
          expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
        });
        return data.access_token;
      }
    }

    if (conn.provider === 'x') {
      const basicAuth = Buffer.from(
        `${process.env['X_CLIENT_ID'] || ''}:${process.env['X_CLIENT_SECRET'] || ''}`,
      ).toString('base64');
      const resp = await fetch('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: conn.refreshToken,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
      };
      if (resp.ok && data.access_token) {
        saveSocialConnection(sid, {
          ...conn,
          accessToken: data.access_token,
          refreshToken: data.refresh_token || conn.refreshToken,
          expiresAt: Date.now() + (data.expires_in || 7200) * 1000,
        });
        return data.access_token;
      }
    }
  } catch (err) {
    console.warn(`Token refresh failed for ${conn.provider}:`, err instanceof Error ? err.message : err);
  }
  return conn.accessToken;
}

const MODEL_NAME = 'gemini-helium';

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
              if (a.type === 'url_citation' && a.url && !seen.has(a.url)) {
                seen.add(a.url);
                sources.push({ url: a.url, title: a.title || a.url });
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

function formatApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message: 'AI service key is not configured. Please check Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'AI rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('403')) {
    return {
      status: 403,
      message: 'AI API key is invalid or unauthorized. Please verify your key in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: msg.length > 240 ? `${msg.slice(0, 240)}...` : msg,
  };
}

// --- Schemas ---
const ProspectSchema = z.object({
  industry: z.string().min(2).max(120),
  location: z.string().max(120).optional().default(''),
  targetRole: z.string().max(120).optional().default('Head of Growth'),
  companySize: z.string().max(60).optional().default(''),
  keywords: z.string().max(300).optional().default(''),
  count: z.number().int().min(1).max(8).optional().default(5),
});

const ResearchSchema = z.object({
  company: z.string().min(1).max(160),
  website: z.string().max(300).optional().default(''),
  role: z.string().max(140).optional().default(''),
  industry: z.string().max(120).optional().default(''),
  valueProp: z.string().max(1000).optional().default(''),
});

const PersonalizeSchema = z.object({
  senderName: z.string().max(120).optional().default(''),
  senderCompany: z.string().max(120).optional().default(''),
  senderRole: z.string().max(120).optional().default(''),
  bookingUrl: z.string().max(300).optional().default(''),
  signature: z.string().max(600).optional().default(''),
  leadName: z.string().min(1).max(160),
  leadRole: z.string().max(140).optional().default(''),
  leadCompany: z.string().min(1).max(160),
  leadIndustry: z.string().max(120).optional().default(''),
  triggerNote: z.string().max(1000).optional().default(''),
  researchSummary: z.string().max(2500).optional().default(''),
  valueProp: z.string().min(3).max(1500),
  ctaGoal: z.string().max(240).optional().default('Reply if open to a brief 15-minute intro call next week.'),
  tone: z.enum(['direct', 'consultative', 'warm', 'executive']).default('direct'),
  length: z.enum(['short', 'standard']).default('short'),
  stepNumber: z.number().int().min(1).max(3).default(1),
  templateSubject: z.string().max(200).optional().default(''),
  templateBody: z.string().max(3000).optional().default(''),
  customAngle: z.string().max(500).optional().default(''),
});

const RewriteSchema = z.object({
  mode: z.enum(['shorten', 'sharpen', 'casual', 'executive', 'sequence']),
  subject: z.string().max(240).optional().default(''),
  body: z.string().max(6000).optional().default(''),
  targetIndustry: z.string().max(120).optional().default(''),
  targetRole: z.string().max(120).optional().default(''),
  valueProp: z.string().max(1500).optional().default(''),
  ctaGoal: z.string().max(240).optional().default(''),
  tone: z.enum(['direct', 'consultative', 'warm', 'executive']).optional().default('direct'),
});

// --- Rate Limiters & Auth Guards for Protected Compute/AI/Data Routes ---
const aiLimiter = createRateLimiter({ windowMs: 60_000, max: 30, bucketName: 'AI automation' });
const videoLimiter = createRateLimiter({ windowMs: 60_000, max: 10, bucketName: 'video processing' });
const officeLimiter = createRateLimiter({ windowMs: 60_000, max: 25, bucketName: 'office & BI studio' });
const integrationLimiter = createRateLimiter({ windowMs: 60_000, max: 20, bucketName: 'external integrations' });

app.use('/api/ai', requireAuth, aiLimiter);
app.use('/api/office', requireAuth, officeLimiter);

// --- Omnichannel Market Demand & Needs Intelligence (protected by requireAuth + aiLimiter) ---
app.post('/api/ai/intel/search', handleIntelSearch);
app.post('/api/ai/intel/analyze-input', (req: Request, res: Response) => {
  intelUpload.array('files', 4)(req, res, (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || 'File upload failed.' });
      return;
    }
    void handleIntelAnalyzeInput(req, res);
  });
});

// --- Pro Docs & Career Studio (12 AI Generators: ATS CV, LinkedIn A–Z, Business Plans & More) ---
app.post('/api/ai/pro-docs/generate', async (req: Request, res: Response) => {
  const parsed = ProDocGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please complete the required document fields.',
    });
    return;
  }
  try {
    const docData = await generateProDocument(parsed.data);
    res.json({ ok: true, document: docData });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Document generation failed.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/pro-docs/export-docx', requireAuth, officeLimiter, async (req: Request, res: Response) => {
  const parsed = ProDocExportDocxSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid document payload for Word export.' });
    return;
  }
  try {
    const buffer = await buildProDocxBuffer(parsed.data);
    const safeSlug = parsed.data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeSlug || 'ruffneck-document'}.docx"`,
    );
    res.send(buffer);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Could not build Word (.docx) document.',
    });
  }
});

// --- Health Check ---
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'RuffNeck Entertainment App', uptimeSec: Math.round(process.uptime()) });
});

// --- Server-Rendered Crawlable SEO Pages, Legal Pages & Dynamic Sitemap ---
app.get('/services/:slug', renderServicePage);
app.get('/platforms/:slug', renderPlatformPage);
app.get('/privacy', renderPrivacyPage);
app.get('/terms', renderTermsPage);
app.get('/sitemap.xml', renderDynamicSitemap);

// --- Integrations Readiness Status (booleans only, zero secrets) ---
app.get('/api/integrations/status', (_req: Request, res: Response) => {
  res.json(getIntegrationsStatus());
});

// --- Direct Email via Resend API ---
app.post('/api/integrations/email/send', requireAuth, integrationLimiter, async (req: Request, res: Response) => {
  const parsed = SendEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid recipient email, subject, and message.' });
    return;
  }
  try {
    const out = await sendEmailViaResend(parsed.data);
    if (!out.configured) {
      res.status(503).json({ configured: false, error: out.error });
      return;
    }
    res.json({ ok: true, id: out.id });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Email send failed.' });
  }
});

// --- WhatsApp Business Cloud API ---
app.post('/api/integrations/whatsapp/send', requireAuth, integrationLimiter, async (req: Request, res: Response) => {
  const parsed = SendWhatsAppSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid phone number and message.' });
    return;
  }
  try {
    const out = await sendWhatsAppCloudMessage(parsed.data);
    if (!out.configured) {
      res.status(503).json({ configured: false, error: out.error });
      return;
    }
    res.json({ ok: true, id: out.id });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'WhatsApp send failed.' });
  }
});

// --- Paystack Checkout Link Initializer ---
app.post('/api/integrations/payments/initialize', requireAuth, integrationLimiter, async (req: Request, res: Response) => {
  const parsed = InitializePaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email, amount (>= ₦100), and label.' });
    return;
  }
  try {
    const out = await initializePaystackCheckout(parsed.data);
    if (!out.configured) {
      res.status(503).json({ configured: false, error: out.error });
      return;
    }
    res.json({ ok: true, authorizationUrl: out.authorizationUrl, reference: out.reference });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Payment initialization failed.' });
  }
});

// --- Nigerian Telecom: Airtime-to-Cash & Data Purchase ---
app.get('/api/telecom/status', (_req: Request, res: Response) => {
  res.json({
    paystackConfigured: Boolean(process.env['PAYSTACK_SECRET_KEY']),
    vtpassConfigured: isVtpassConfigured(),
    whatsappCloudConfigured: Boolean(
      process.env['WHATSAPP_ACCESS_TOKEN'] && process.env['WHATSAPP_PHONE_NUMBER_ID'],
    ),
  });
});

app.post('/api/telecom/quote', (req: Request, res: Response) => {
  const parsed = AirtimeQuoteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Select a valid network and amount between ₦100 and ₦500,000.' });
    return;
  }
  const quote = calculateAirtimeCashQuote(parsed.data.network, parsed.data.amountNgn);
  res.json({ quote });
});

app.post('/api/telecom/verify-bank', requireAuth, integrationLimiter, async (req: Request, res: Response) => {
  const parsed = VerifyBankSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please select a bank and enter a valid 10-digit account number.' });
    return;
  }
  try {
    const out = await resolveNigerianBankAccount(parsed.data.bankCode, parsed.data.accountNumber);
    if (!out.configured) {
      res.status(503).json({ configured: false, error: out.error });
      return;
    }
    res.json({ ok: true, accountName: out.accountName, accountNumber: out.accountNumber });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not verify bank account.' });
  }
});

app.post('/api/telecom/airtime-to-cash/prepare', requireAuth, integrationLimiter, (req: Request, res: Response) => {
  const parsed = AirtimeOrderPrepareSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please complete all required exchange fields.',
    });
    return;
  }
  try {
    const order = buildServerAirtimeOrder(parsed.data);
    res.json({ ok: true, order });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not prepare exchange order.' });
  }
});

app.post('/api/telecom/data/purchase', requireAuth, integrationLimiter, async (req: Request, res: Response) => {
  const parsed = DataOrderPurchaseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please choose a valid data plan and enter an 11-digit Nigerian phone number.' });
    return;
  }
  try {
    const out = await vendDataViaVtpass(parsed.data);
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Data purchase failed.' });
  }
});

// --- Nigerian Everyday Essentials (12 Daily Utility, Bill & Business Services) ---
app.get('/api/essentials/status', (_req: Request, res: Response) => {
  res.json({
    paystackConfigured: Boolean(process.env['PAYSTACK_SECRET_KEY']),
    vtpassConfigured: isVtpassConfigured(),
    whatsappCloudConfigured: Boolean(
      process.env['WHATSAPP_ACCESS_TOKEN'] && process.env['WHATSAPP_PHONE_NUMBER_ID'],
    ),
  });
});

app.post('/api/essentials/verify', requireAuth, integrationLimiter, async (req: Request, res: Response) => {
  const parsed = EssentialVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid provider and meter/smartcard/account number.' });
    return;
  }
  try {
    const result = await verifyEssentialCustomerRef(parsed.data);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not verify reference.' });
  }
});

app.post('/api/essentials/prepare', requireAuth, integrationLimiter, async (req: Request, res: Response) => {
  const parsed = EssentialPrepareSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please complete all required order fields.',
    });
    return;
  }
  try {
    const result = await prepareOrVendEssentialOrder(parsed.data);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not prepare essential order.' });
  }
});

// --- Background Social Auto-Scheduler Queue ---
const SchedulerCreateSchema = z.object({
  platform: z.enum(['linkedin', 'x', 'facebook', 'instagram']),
  caption: z.string().min(1).max(3500),
  scheduledForIso: z.string().min(10).max(40),
  imageDataUrl: z.string().max(4_500_000).optional(),
});

app.get('/api/scheduler/jobs', requireAuth, (req: Request, res: Response) => {
  const uid = req.authUser!.uid;
  res.json({ jobs: listScheduledJobsForUser(uid) });
});

app.post('/api/scheduler/jobs', requireAuth, integrationLimiter, (req: Request, res: Response) => {
  const parsed = SchedulerCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid scheduled post payload.' });
    return;
  }
  const ts = new Date(parsed.data.scheduledForIso).getTime();
  if (!Number.isFinite(ts)) {
    res.status(400).json({ error: 'Please provide a valid scheduled date and time.' });
    return;
  }
  const sessionId = (req.cookies?.[SESSION_COOKIE_NAME] as string) || '';
  const job = enqueueScheduledJob({
    ownerUid: req.authUser!.uid,
    sessionId,
    platform: parsed.data.platform,
    caption: parsed.data.caption,
    imageDataUrl: parsed.data.imageDataUrl,
    scheduledForIso: new Date(ts).toISOString(),
  });
  res.status(201).json({ ok: true, job });
});

app.delete('/api/scheduler/jobs/:id', requireAuth, (req: Request, res: Response) => {
  const ok = cancelScheduledJob(req.authUser!.uid, req.params['id'] || '');
  if (!ok) {
    res.status(404).json({ error: 'Queued post not found or already processed.' });
    return;
  }
  res.json({ ok: true });
});

// --- Deep Data Science & BI Analytics (Correlations, Anomalies, Forecasting) ---
const DeepAnalyticsSchema = z.object({
  rows: z.array(z.record(z.string(), z.union([z.string(), z.number()]))).min(3).max(500),
  columns: z.array(z.string()).max(60).optional(),
});

app.post('/api/office/excel/deep-analytics', (req: Request, res: Response) => {
  const parsed = DeepAnalyticsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide at least 3 rows of data for statistical analysis.' });
    return;
  }
  const analytics = runDeepAnalytics(parsed.data.rows, parsed.data.columns);
  res.json({ analytics });
});

// --- Endpoint 1: AI Lead Discovery with Google Search Grounding ---
app.post('/api/ai/prospect', async (req: Request, res: Response) => {
  const parsed = ProspectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid prospecting criteria provided.' });
    return;
  }

  const { industry, location, targetRole, companySize, keywords, count } = parsed.data;

  try {
    const ai = getAiClient();
    const prompt = [
      `Find ${count} REAL, currently operating B2B companies that match this ideal customer profile:`,
      `- Industry: ${industry}`,
      location ? `- Location / Region: ${location}` : '',
      companySize ? `- Company size target: ${companySize}` : '',
      keywords ? `- Focus / keywords / signals: ${keywords}` : '',
      `- Likely buyer role to target: ${targetRole || 'Decision Maker'}`,
      '',
      'Use Google Search to identify real companies, their actual official website URLs, and a real recent business signal/trigger (such as product launch, expansion, hiring trend, funding round, partnership, or positioning).',
      'IMPORTANT: Never invent fake personal email addresses. Leave contactEmail empty ("") unless a verified general company address (like hello@ or sales@) is explicitly published. For contactName, only include a publicly verifiable executive name if clearly returned in search results; otherwise leave contactName empty ("") so the user knows to confirm the individual contact.',
      '',
      'Return ONLY a valid JSON object matching this exact structure (no markdown commentary outside JSON):',
      '{',
      '  "prospects": [',
      '    {',
      '      "company": "Company Name",',
      '      "website": "https://example.com",',
      '      "industry": "Sub-industry",',
      '      "location": "City, Country",',
      '      "companySize": "e.g. 50-200 employees",',
      '      "contactName": "Real Executive Name or empty string",',
      '      "contactRole": "Target role title",',
      '      "contactEmail": "",',
      '      "triggerNote": "One specific, verifiable recent signal or positioning detail for outreach personalization.",',
      '      "researchSummary": "2-sentence overview of what the company does and why they fit the target ICP.",',
      '      "sourceUrl": "https://... (direct URL backing the company or news signal)"',
      '    }',
      '  ]',
      '}',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      tools: [{ type: 'google_search' }],
      system_instruction:
        'You are a disciplined B2B sales research analyst. Only report real companies found via search. Never fabricate people, funding figures, or personal email addresses. Respond with strict JSON.',
      store: false,
    });

    const rawText = interaction.output_text ?? '';
    const sources = extractSources(interaction.steps);
    const jsonObj = extractJsonObject(rawText);
    const rawList = Array.isArray(jsonObj.prospects) ? jsonObj.prospects : [];

    const prospects = rawList
      .slice(0, count)
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const p = item as Record<string, unknown>;
        const company = typeof p.company === 'string' ? p.company.trim().slice(0, 160) : '';
        if (!company) return null;
        const contactName =
          typeof p.contactName === 'string' ? p.contactName.trim().slice(0, 160) : '';
        return {
          company,
          website: typeof p.website === 'string' ? p.website.trim().slice(0, 300) : '',
          industry: typeof p.industry === 'string' ? p.industry.trim().slice(0, 120) : industry,
          location: typeof p.location === 'string' ? p.location.trim().slice(0, 120) : location,
          companySize:
            typeof p.companySize === 'string' ? p.companySize.trim().slice(0, 60) : companySize,
          contactName,
          contactRole:
            typeof p.contactRole === 'string' && p.contactRole.trim()
              ? p.contactRole.trim().slice(0, 140)
              : targetRole || 'Decision Maker',
          contactEmail:
            typeof p.contactEmail === 'string' ? p.contactEmail.trim().slice(0, 200) : '',
          triggerNote:
            typeof p.triggerNote === 'string' ? p.triggerNote.trim().slice(0, 1000) : '',
          researchSummary:
            typeof p.researchSummary === 'string' ? p.researchSummary.trim().slice(0, 2500) : '',
          sourceUrl: typeof p.sourceUrl === 'string' ? p.sourceUrl.trim().slice(0, 400) : '',
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    res.json({ prospects, sources });
  } catch (err) {
    console.error('Error in /api/ai/prospect:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Endpoint 2: AI Account Research & Personalization Hooks ---
app.post('/api/ai/research', async (req: Request, res: Response) => {
  const parsed = ResearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid company research request.' });
    return;
  }

  const { company, website, role, industry, valueProp } = parsed.data;

  try {
    const ai = getAiClient();
    const prompt = [
      `Research the real B2B company "${company}"${website ? ` (${website})` : ''}${industry ? ` in ${industry}` : ''}.`,
      role ? `We plan to email their ${role}.` : '',
      valueProp ? `Our offer: ${valueProp}` : '',
      '',
      'Use Google Search to find verified facts about their business model, recent news, product launches, hiring priorities, or market focus.',
      'Return ONLY a valid JSON object matching:',
      '{',
      '  "researchSummary": "Concise 3-4 sentence account brief focused on commercial priorities and buying triggers.",',
      '  "triggerNote": "The single sharpest timely hook to open a cold email with.",',
      '  "hooks": ["Opening hook idea 1", "Opening hook idea 2", "Opening hook idea 3"]',
      '}',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      tools: [{ type: 'google_search' }],
      system_instruction:
        'You are a sharp B2B outbound researcher. Never invent news or numbers. Only synthesize facts supported by search results. Return strict JSON.',
      store: false,
    });

    const rawText = interaction.output_text ?? '';
    const sources = extractSources(interaction.steps);
    const jsonObj = extractJsonObject(rawText);

    const hooks = Array.isArray(jsonObj.hooks)
      ? jsonObj.hooks
          .filter((h): h is string => typeof h === 'string' && h.trim().length > 0)
          .map((h) => h.trim().slice(0, 320))
          .slice(0, 4)
      : [];

    res.json({
      researchSummary:
        typeof jsonObj.researchSummary === 'string'
          ? jsonObj.researchSummary.trim().slice(0, 2500)
          : '',
      triggerNote:
        typeof jsonObj.triggerNote === 'string' ? jsonObj.triggerNote.trim().slice(0, 1000) : '',
      hooks,
      sources,
    });
  } catch (err) {
    console.error('Error in /api/ai/research:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Endpoint 3: AI Cold Email Personalization ---
app.post('/api/ai/personalize', async (req: Request, res: Response) => {
  const parsed = PersonalizeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide lead name, company, and value proposition.' });
    return;
  }

  const d = parsed.data;
  const toneGuide: Record<typeof d.tone, string> = {
    direct: 'Crisp, peer-to-peer, zero fluff, understated confidence. Short sentences.',
    consultative: 'Thoughtful advisor tone. Lead with an operational insight or observation.',
    warm: 'Conversational, human, polite, respectful of time. Never overly enthusiastic.',
    executive: 'Brief boardroom style. Strategic impact, compressed language, no filler.',
  };

  const stepGuide: Record<number, string> = {
    1: 'Step 1 (Initial Cold Email): Lead with a specific personalized observation/hook, connect it concisely to one concrete outcome, end with a low-friction question CTA.',
    2: 'Step 2 (Value Follow-Up, 3-4 days later): Keep very brief. Add a fresh angle, proof framing, or specific operational takeaway without guilt-tripping or saying "just checking in".',
    3: 'Step 3 (Final Check-in / Breakup): Respectful, concise close-the-loop note offering to reconnect later if priorities shift. No passive-aggressive lines.',
  };

  const wordTarget =
    d.length === 'short' ? '55 to 85 words (strictly concise)' : '95 to 140 words';

  try {
    const ai = getAiClient();
    const prompt = [
      'Write a highly personalized, plain-text B2B cold email.',
      '',
      'SENDER:',
      `- Name: ${d.senderName || '[Your Name]'}`,
      `- Company: ${d.senderCompany || '[Your Company]'}`,
      d.senderRole ? `- Role: ${d.senderRole}` : '',
      d.bookingUrl ? `- Optional booking URL (use only if natural): ${d.bookingUrl}` : '',
      d.signature ? `- Preferred signature:\n${d.signature}` : '',
      '',
      'PROSPECT:',
      `- Name: ${d.leadName}`,
      d.leadRole ? `- Role: ${d.leadRole}` : '',
      `- Company: ${d.leadCompany}`,
      d.leadIndustry ? `- Industry: ${d.leadIndustry}` : '',
      d.triggerNote ? `- Trigger / Signal: ${d.triggerNote}` : '',
      d.researchSummary ? `- Account Research: ${d.researchSummary}` : '',
      '',
      'CAMPAIGN:',
      `- Step: ${stepGuide[d.stepNumber] || stepGuide[1]}`,
      `- Value Proposition: ${d.valueProp}`,
      `- Desired CTA: ${d.ctaGoal}`,
      `- Tone: ${toneGuide[d.tone]}`,
      `- Target Body Length: ${wordTarget}`,
      d.templateSubject ? `- Reference Subject Template: ${d.templateSubject}` : '',
      d.templateBody ? `- Reference Body Template:\n${d.templateBody}` : '',
      d.customAngle ? `- Specific Angle Requested: ${d.customAngle}` : '',
      '',
      'HARD RULES:',
      '- Never use clichés like "I hope this email finds you well", "My name is", "I wanted to reach out", "game-changer", "synergy", "revolutionary", "just circling back", or "bump".',
      '- Never use exclamation marks in subject lines and avoid spam trigger words (FREE, ACT NOW, GUARANTEE, 100%, $$$).',
      '- Subject line should be lowercase or natural sentence case, 2-6 words, specific and understated.',
      '- Do NOT fabricate fake case study metrics that were not provided.',
      '- Output plain text (no Markdown bold/bullets unless truly needed for readability).',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction:
        'You are a top-performing B2B outbound copywriter known for concise, researched cold emails that earn high reply rates from skeptical executives.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            subject: {
              type: 'string',
              description: 'Primary subject line (2-6 words, natural, understated).',
            },
            altSubject: {
              type: 'string',
              description: 'An alternate A/B test subject line.',
            },
            openingHook: {
              type: 'string',
              description: 'The exact personalized opening line referencing the prospect.',
            },
            body: {
              type: 'string',
              description: 'Full ready-to-send email body including greeting and sign-off.',
            },
            personalizationNotes: {
              type: 'string',
              description: 'One short sentence explaining the personalization angle used.',
            },
          },
          required: ['subject', 'altSubject', 'openingHook', 'body', 'personalizationNotes'],
        },
      },
      store: false,
    });

    const data = JSON.parse((interaction.output_text ?? '{}').trim()) as Record<string, string>;
    res.json({
      subject: (data.subject || '').slice(0, 240),
      altSubject: (data.altSubject || '').slice(0, 240),
      openingHook: (data.openingHook || '').slice(0, 600),
      body: (data.body || '').slice(0, 6000),
      personalizationNotes: (data.personalizationNotes || '').slice(0, 500),
    });
  } catch (err) {
    console.error('Error in /api/ai/personalize:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Endpoint 4: Rewrite Email or Generate 3-Step Campaign Sequence ---
app.post('/api/ai/rewrite', async (req: Request, res: Response) => {
  const parsed = RewriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid rewrite request.' });
    return;
  }

  const { mode, subject, body, targetIndustry, targetRole, valueProp, ctaGoal, tone } = parsed.data;

  try {
    const ai = getAiClient();

    if (mode === 'sequence') {
      const prompt = [
        'Create a crisp 3-step B2B cold email sequence using merge tokens {{firstName}}, {{company}}, {{role}}, and {{trigger}}.',
        `Target industry: ${targetIndustry || 'B2B SaaS'}`,
        `Target role: ${targetRole || 'VP of Operations'}`,
        `Value proposition: ${valueProp}`,
        ctaGoal ? `CTA goal: ${ctaGoal}` : '',
        `Tone: ${tone}`,
        'Each email must be under 90 words, plain text, natural, no spammy clichés, no exclamation marks in subject lines.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: 'You design sharp, concise B2B outbound email sequences.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              step1Subject: { type: 'string' },
              step1Body: { type: 'string' },
              step2Subject: { type: 'string' },
              step2Body: { type: 'string' },
              step3Subject: { type: 'string' },
              step3Body: { type: 'string' },
            },
            required: [
              'step1Subject',
              'step1Body',
              'step2Subject',
              'step2Body',
              'step3Subject',
              'step3Body',
            ],
          },
        },
        store: false,
      });

      res.json(JSON.parse((interaction.output_text ?? '{}').trim()));
      return;
    }

    const modeInstruction: Record<string, string> = {
      shorten: 'Cut this email length by roughly 35-45% while preserving the hook, value, and CTA.',
      sharpen: 'Remove any weak phrasing, fluff, or passive language. Make every sentence direct and clear.',
      casual: 'Rewrite to sound warmer, more human, and conversational without becoming unprofessional.',
      executive: 'Rewrite for a busy C-level reader: ultra-tight, strategic framing, no filler.',
    };

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: [
        modeInstruction[mode],
        `Current subject: ${subject}`,
        `Current body:\n${body}`,
      ].join('\n\n'),
      system_instruction: 'You edit cold emails for maximum clarity and reply rate.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            subject: { type: 'string' },
            body: { type: 'string' },
          },
          required: ['subject', 'body'],
        },
      },
      store: false,
    });

    res.json(JSON.parse((interaction.output_text ?? '{}').trim()));
  } catch (err) {
    console.error('Error in /api/ai/rewrite:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Endpoint 5: Buyer-Intent Customer Finder (Keyword -> Real People Asking for Service) ---
const FindBuyersSchema = z.object({
  keyword: z.string().min(2).max(120),
  location: z.string().max(120).optional().default('Nigeria'),
  platforms: z.array(z.string()).max(8).optional().default(['Reddit', 'LinkedIn', 'X', 'Facebook', 'Forums', 'Web']),
  brandName: z.string().max(120).optional().default('RuffNeck Entertainment'),
  offerPitch: z.string().max(600).optional().default(''),
  ctaContact: z.string().max(200).optional().default(''),
  count: z.number().int().min(3).max(8).optional().default(6),
});

app.post('/api/ai/find-buyers', async (req: Request, res: Response) => {
  const parsed = FindBuyersSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid service keyword (at least 2 characters).' });
    return;
  }

  const { keyword, location, platforms, brandName, offerPitch, ctaContact, count } = parsed.data;

  try {
    const ai = getAiClient();
    const prompt = [
      `Search the live web using Google Search for REAL public posts, threads, discussions, comments, Q&A pages, or requests from people, job seekers, or businesses actively looking for or needing "${keyword}" services/products.`,
      location ? `Prioritize location/market: ${location} (also include relevant English-language global requests if local threads are scarce).` : '',
      `Target platforms & sources to search: ${platforms.join(', ')}.`,
      '',
      'Examples of high-intent search queries to run internally:',
      `- "need a ${keyword}" OR "looking for ${keyword}" OR "who can do my ${keyword}" OR "recommend a ${keyword}" ${location}`,
      `- site:reddit.com "${keyword}" ("need help" OR "review" OR "writer" OR "hire" OR "looking for")`,
      `- site:linkedin.com/posts "${keyword}" ("looking for" OR "need" OR "recommend" OR "help")`,
      `- site:x.com OR site:twitter.com "${keyword}" ("need a" OR "looking for" OR "who does")`,
      `- site:nairaland.com OR site:quora.com "${keyword}" ("need" OR "help" OR "recommend")`,
      '',
      `For each result, also write a short, helpful, non-spammy public reply / DM pitch on behalf of ${brandName}${offerPitch ? ` (${offerPitch})` : ''}${ctaContact ? ` — contact: ${ctaContact}` : ''}.`,
      'IMPORTANT: Only include real public pages/posts found in Google Search. Never invent URLs, fake usernames, or fake quotes. If an author name is not visible, put "Public thread poster" or the forum/community name.',
      '',
      `Return ONLY valid JSON with up to ${count} buyer-intent opportunities:`,
      '{',
      '  "signals": [',
      '    {',
      '      "platform": "Reddit | LinkedIn | X | Facebook | Nairaland | Quora | Forum | Web",',
      '      "authorName": "Username / name if visible, or thread community",',
      '      "needSummary": "Concise 1-sentence description of what they need",',
      '      "quoteSnippet": "Short snippet or paraphrase directly grounded in the post",',
      '      "intentLevel": "High intent | Active request | Recommendation needed",',
      '      "location": "City/country if mentioned, otherwise General",',
      '      "postUrl": "Direct verified URL from search results",',
      '      "suggestedReply": "Friendly, helpful 2-4 sentence reply/DM pitching the service naturally with CTA"',
      '    }',
      '  ]',
      '}',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      tools: [{ type: 'google_search' }],
      system_instruction:
        'You are a buyer-intent lead hunter specializing in social listening and search intent discovery. Only return real URLs and threads returned by Google Search. Never fabricate posts, emails, or people. Output strict JSON only.',
      store: false,
    });

    const sources = extractSources(interaction.steps);
    const jsonObj = extractJsonObject(interaction.output_text ?? '');
    const rawList = Array.isArray(jsonObj.signals) ? jsonObj.signals : [];

    const signals = rawList
      .slice(0, count)
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const s = item as Record<string, unknown>;
        const needSummary = typeof s.needSummary === 'string' ? s.needSummary.trim().slice(0, 400) : '';
        const postUrl = typeof s.postUrl === 'string' ? s.postUrl.trim().slice(0, 400) : '';
        if (!needSummary) return null;
        const rawIntent = typeof s.intentLevel === 'string' ? s.intentLevel : '';
        const intentLevel =
          rawIntent === 'High intent' || rawIntent === 'Active request' || rawIntent === 'Recommendation needed'
            ? rawIntent
            : 'Active request';
        return {
          platform: typeof s.platform === 'string' && s.platform.trim() ? s.platform.trim().slice(0, 60) : 'Web',
          authorName:
            typeof s.authorName === 'string' && s.authorName.trim()
              ? s.authorName.trim().slice(0, 140)
              : 'Public Thread Poster',
          needSummary,
          quoteSnippet: typeof s.quoteSnippet === 'string' ? s.quoteSnippet.trim().slice(0, 500) : '',
          intentLevel,
          location: typeof s.location === 'string' ? s.location.trim().slice(0, 100) : location || 'General',
          postUrl,
          suggestedReply:
            typeof s.suggestedReply === 'string' ? s.suggestedReply.trim().slice(0, 900) : '',
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    res.json({ signals, sources });
  } catch (err) {
    console.error('Error in /api/ai/find-buyers:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Endpoint 6: Social Media Manager Content Calendar & Flyer Blueprints ---
const SocialPlanSchema = z.object({
  serviceFocus: z.string().min(2).max(160),
  goal: z.string().max(160).optional().default('Lead Generation & WhatsApp Inquiries'),
  platforms: z.array(z.enum(['instagram', 'linkedin', 'facebook', 'x', 'tiktok', 'youtube'])).min(1).max(6),
  count: z.number().int().min(1).max(7).optional().default(5),
  startDate: z.string().max(40).optional().default(''),
  brandName: z.string().max(120).optional().default('RuffNeck Entertainment'),
  audience: z.string().max(240).optional().default('Nigerian SMEs, job seekers, and global remote clients'),
  whatsapp: z.string().max(60).optional().default('+234 803 380 7856'),
  website: z.string().max(240).optional().default('https://ruffneck-entertainment.vercel.app'),
  theme: z.enum(['ruffneck_navy', 'clean_cobalt', 'editorial_light', 'obsidian_gold', 'forest_pro']).optional().default('ruffneck_navy'),
  aspect: z.enum(['square', 'portrait', 'landscape', 'story']).optional().default('square'),
});

app.post('/api/ai/social-plan', async (req: Request, res: Response) => {
  const parsed = SocialPlanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid social content plan configuration.' });
    return;
  }

  const d = parsed.data;
  const baseDate = d.startDate ? new Date(`${d.startDate}T10:00:00`) : new Date();
  if (Number.isNaN(baseDate.getTime())) {
    baseDate.setTime(Date.now());
  }

  try {
    const ai = getAiClient();
    const prompt = [
      `Act as a senior Social Media Manager and Conversion Copywriter for ${d.brandName}.`,
      `Create a ${d.count}-post scheduled content campaign promoting: "${d.serviceFocus}".`,
      `- Campaign Goal: ${d.goal}`,
      `- Target Audience: ${d.audience}`,
      `- Platforms to rotate across: ${d.platforms.join(', ')}`,
      `- Call-to-action contact: WhatsApp ${d.whatsapp} | Website ${d.website}`,
      `- Schedule starting on: ${baseDate.toISOString().slice(0, 10)} (space posts naturally over consecutive or alternating days with smart posting times like 09:00, 12:30, or 18:00).`,
      '',
      'Each post MUST include:',
      '- A scroll-stopping caption tailored to its specific platform (concise for X, authoritative for LinkedIn, engaging & scannable for Instagram/Facebook/TikTok).',
      '- Commercial-grade flyer text designed to fit cleanly on a 1080px social graphic (short punchy headline <= 8 words, concise subheadline <= 16 words, exactly 3 crisp benefit bullets <= 7 words each, CTA button text <= 4 words).',
      '- Relevant, non-spammy hashtags (4-8 hashtags).',
      '- Zero fake statistics or unverifiable income guarantees.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction:
        'You are an experienced social media strategist creating high-converting, ready-to-publish content calendars and graphic flyer copy.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            posts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  platform: { type: 'string' },
                  contentPillar: { type: 'string' },
                  dayOffset: { type: 'integer' },
                  postingTime: { type: 'string' },
                  caption: { type: 'string' },
                  hashtags: { type: 'string' },
                  flyerHeadline: { type: 'string' },
                  flyerSubheadline: { type: 'string' },
                  flyerPoint1: { type: 'string' },
                  flyerPoint2: { type: 'string' },
                  flyerPoint3: { type: 'string' },
                  flyerCta: { type: 'string' },
                },
                required: [
                  'platform',
                  'contentPillar',
                  'dayOffset',
                  'postingTime',
                  'caption',
                  'hashtags',
                  'flyerHeadline',
                  'flyerSubheadline',
                  'flyerPoint1',
                  'flyerPoint2',
                  'flyerPoint3',
                  'flyerCta',
                ],
              },
            },
          },
          required: ['posts'],
        },
      },
      store: false,
    });

    const parsedJson = JSON.parse((interaction.output_text ?? '{}').trim()) as {
      posts?: Array<Record<string, unknown>>;
    };
    const allowedPlatforms = new Set(d.platforms);

    const posts = (parsedJson.posts || []).slice(0, d.count).map((p, idx) => {
      const offset = typeof p.dayOffset === 'number' ? Math.max(0, Math.min(30, p.dayOffset)) : idx;
      const dt = new Date(baseDate.getTime() + offset * 24 * 60 * 60 * 1000);
      const timeStr = typeof p.postingTime === 'string' && /^\d{1,2}:\d{2}/.test(p.postingTime.trim())
        ? p.postingTime.trim().slice(0, 5)
        : '10:00';
      const scheduledFor = `${dt.toISOString().slice(0, 10)}T${timeStr}`;
      const rawPlat = String(p.platform || '').toLowerCase();
      const platform = allowedPlatforms.has(rawPlat as typeof d.platforms[number])
        ? rawPlat
        : d.platforms[idx % d.platforms.length];

      return {
        platform,
        serviceTag: d.serviceFocus.slice(0, 120),
        contentPillar: String(p.contentPillar || 'Value & Offer').slice(0, 120),
        scheduledFor,
        caption: String(p.caption || '').slice(0, 3500),
        hashtags: String(p.hashtags || '').slice(0, 500),
        flyerHeadline: String(p.flyerHeadline || d.serviceFocus).slice(0, 140),
        flyerSubheadline: String(p.flyerSubheadline || '').slice(0, 240),
        flyerPoint1: String(p.flyerPoint1 || '').slice(0, 160),
        flyerPoint2: String(p.flyerPoint2 || '').slice(0, 160),
        flyerPoint3: String(p.flyerPoint3 || '').slice(0, 160),
        flyerCta: String(p.flyerCta || 'Message Us Today').slice(0, 80),
        flyerTheme: d.theme,
        flyerAspect: d.aspect,
        status: 'scheduled',
      };
    });

    res.json({ posts });
  } catch (err) {
    console.error('Error in /api/ai/social-plan:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Endpoint 7: Commercial Digital Product / eBook Automation Engine ---
const EbookSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('outline'),
    topic: z.string().min(3).max(200),
    audience: z.string().max(260).optional().default('Professionals, job seekers, and SME owners'),
    author: z.string().max(140).optional().default('Zakariya Hassan'),
    brandName: z.string().max(140).optional().default('RuffNeck Entertainment'),
    priceLabel: z.string().max(60).optional().default('₦5,000'),
    chapterCount: z.number().int().min(3).max(8).optional().default(5),
    tone: z.string().max(120).optional().default('Practical, authoritative, action-oriented'),
  }),
  z.object({
    mode: z.literal('chapter'),
    bookTitle: z.string().min(2).max(180),
    bookSubtitle: z.string().max(260).optional().default(''),
    audience: z.string().max(260).optional().default(''),
    chapterNumber: z.number().int().min(1).max(12),
    chapterTitle: z.string().min(1).max(180),
    chapterSummary: z.string().max(600).optional().default(''),
    allChapterTitles: z.array(z.string()).max(12).optional().default([]),
    brandName: z.string().max(140).optional().default('RuffNeck Entertainment'),
  }),
  z.object({
    mode: z.literal('sales'),
    bookTitle: z.string().min(2).max(180),
    bookSubtitle: z.string().max(260).optional().default(''),
    audience: z.string().max(260).optional().default(''),
    priceLabel: z.string().max(60).optional().default('₦5,000'),
    brandName: z.string().max(140).optional().default('RuffNeck Entertainment'),
    chapterTitles: z.array(z.string()).max(12).optional().default([]),
    ctaContact: z.string().max(240).optional().default(''),
  }),
]);

app.post('/api/ai/ebook', async (req: Request, res: Response) => {
  const parsed = EbookSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid eBook automation request.' });
    return;
  }

  const d = parsed.data;
  try {
    const ai = getAiClient();

    if (d.mode === 'outline') {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: [
          `Plan a commercial-grade, sellable digital eBook on: "${d.topic}".`,
          `Target audience: ${d.audience}`,
          `Author: ${d.author} (${d.brandName})`,
          `Target price point: ${d.priceLabel}`,
          `Number of chapters: ${d.chapterCount}`,
          `Editorial voice: ${d.tone}`,
          '',
          'Design it like a high-value practical handbook buyers gladly pay for (clear promise, logical progression from fundamentals -> execution frameworks -> templates/checklists -> 30-day action plan).',
        ].join('\n'),
        system_instruction:
          'You are a commercial non-fiction book editor who designs bestselling practical guides and digital products.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              subtitle: { type: 'string' },
              description: { type: 'string', description: 'Compelling 3-sentence back-cover / store blurb.' },
              chapters: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    chapterNumber: { type: 'integer' },
                    title: { type: 'string' },
                    summary: { type: 'string' },
                  },
                  required: ['chapterNumber', 'title', 'summary'],
                },
              },
            },
            required: ['title', 'subtitle', 'description', 'chapters'],
          },
        },
        store: false,
      });

      res.json(JSON.parse((interaction.output_text ?? '{}').trim()));
      return;
    }

    if (d.mode === 'chapter') {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: [
          `Write Chapter ${d.chapterNumber} of the commercial eBook "${d.bookTitle}"${d.bookSubtitle ? `: ${d.bookSubtitle}` : ''}.`,
          `Chapter Title: ${d.chapterTitle}`,
          d.chapterSummary ? `Chapter Objective: ${d.chapterSummary}` : '',
          d.audience ? `Target Reader: ${d.audience}` : '',
          `Publisher: ${d.brandName}`,
          d.allChapterTitles.length > 0
            ? `Full Book TOC (avoid repeating other chapters):\n${d.allChapterTitles.map((t, i) => `${i + 1}. ${t}`).join('\n')}`
            : '',
          '',
          'Write 650 to 950 words of genuinely useful, commercial-grade Markdown prose including:',
          '- A compelling opening paragraph framing the reader pain point.',
          '- 3 to 4 crisp "##" subheadings teaching concrete steps, frameworks, or templates.',
          '- Practical, realistic examples (no fabricated stats).',
          '- A "### Action Checklist" section at the end with 4–5 concrete items the reader can execute immediately.',
          'Do NOT include the chapter title heading itself at the very top (the layout renderer prints the chapter number and title automatically).',
        ]
          .filter(Boolean)
          .join('\n'),
        system_instruction:
          'You are a bestselling practical non-fiction ghostwriter. Every paragraph must teach something concrete, actionable, and worthy of a paid commercial eBook.',
        store: false,
      });

      res.json({
        content: (interaction.output_text ?? '').trim().slice(0, 15500),
      });
      return;
    }

    // mode === 'sales'
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: [
        `Write high-converting digital store sales page copy (for Selar, Paystack Store, or Gumroad) for this eBook:`,
        `- Title: ${d.bookTitle}`,
        d.bookSubtitle ? `- Subtitle: ${d.bookSubtitle}` : '',
        `- Price: ${d.priceLabel}`,
        `- Brand: ${d.brandName}`,
        d.audience ? `- Audience: ${d.audience}` : '',
        d.chapterTitles.length > 0
          ? `- Chapters:\n${d.chapterTitles.map((t, i) => `${i + 1}. ${t}`).join('\n')}`
          : '',
        d.ctaContact ? `- Direct inquiry / WhatsApp: ${d.ctaContact}` : '',
        '',
        'Include: Headline hook, Problem/Solution framing, "What You Will Learn" bullet list, "Who This Is For", Short FAQ (3 questions), and clear Buy/Download CTA. Clean plain text/Markdown. No hype or fake testimonials.',
      ]
        .filter(Boolean)
        .join('\n'),
      system_instruction:
        'You write clear, trustworthy, conversion-focused digital product sales pages.',
      store: false,
    });

    res.json({
      salesCopy: (interaction.output_text ?? '').trim().slice(0, 3900),
    });
  } catch (err) {
    console.error('Error in /api/ai/ebook:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Social Media OAuth 2.0 (LinkedIn, X, Meta FB/IG) ---
function getOrCreateSessionId(req: Request, res: Response): string {
  const existing = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (existing && /^[a-f0-9]{64}$/.test(existing)) return existing;
  const sid = crypto.randomBytes(32).toString('hex');
  res.cookie(SESSION_COOKIE_NAME, sid, {
    ...BASE_COOKIE_OPTIONS,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return sid;
}

app.get('/api/social/status', (req: Request, res: Response) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const conns = getSocialConnections(sid);
  const providers: OAuthSocialProvider[] = ['youtube', 'linkedin', 'x', 'meta'];
  res.json({
    providers: providers.map((provider) => {
      const c = conns[provider];
      return {
        provider,
        configured: isProviderConfigured(provider),
        connected: Boolean(c),
        accountName: c?.accountName,
        pageName: c?.pageName,
        igLinked: Boolean(c?.igUserId),
      };
    }),
    callbackUrl: getRedirectUri('/auth/callback'),
  });
});

app.get('/api/auth/url', (req: Request, res: Response) => {
  const rawProvider = typeof req.query['provider'] === 'string' ? req.query['provider'] : '';
  if (
    rawProvider !== 'youtube' &&
    rawProvider !== 'linkedin' &&
    rawProvider !== 'x' &&
    rawProvider !== 'meta'
  ) {
    res
      .status(400)
      .json({ error: 'Select a valid provider (youtube, linkedin, x, or meta).' });
    return;
  }
  const provider: OAuthSocialProvider = rawProvider;
  const redirectUri = getRedirectUri('/auth/callback');

  if (provider === 'youtube') {
    const clientId = process.env['YOUTUBE_CLIENT_ID'];
    if (!clientId || !process.env['YOUTUBE_CLIENT_SECRET']) {
      res.status(400).json({
        error:
          'YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET are not configured in Settings > Secrets.',
      });
      return;
    }
    const { state, nonce } = createOAuthState('youtube');
    res.cookie(STATE_COOKIE_NAME, nonce, { ...STATE_COOKIE_BASE, maxAge: 10 * 60 * 1000 });
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      state,
      access_type: 'offline',
      prompt: 'consent',
      scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
    });
    res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
    return;
  }

  if (provider === 'linkedin') {
    const clientId = process.env['LINKEDIN_CLIENT_ID'];
    if (!clientId || !process.env['LINKEDIN_CLIENT_SECRET']) {
      res.status(400).json({
        error: 'LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET are not configured in Settings > Secrets.',
      });
      return;
    }
    const { state, nonce } = createOAuthState('linkedin');
    res.cookie(STATE_COOKIE_NAME, nonce, { ...STATE_COOKIE_BASE, maxAge: 10 * 60 * 1000 });
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      state,
      scope: 'openid profile w_member_social',
    });
    res.json({ url: `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}` });
    return;
  }

  if (provider === 'x') {
    const clientId = process.env['X_CLIENT_ID'];
    if (!clientId || !process.env['X_CLIENT_SECRET']) {
      res.status(400).json({
        error: 'X_CLIENT_ID and X_CLIENT_SECRET are not configured in Settings > Secrets.',
      });
      return;
    }
    const { codeVerifier, codeChallenge } = createPkcePair();
    const { state, nonce } = createOAuthState('x', codeVerifier);
    res.cookie(STATE_COOKIE_NAME, nonce, { ...STATE_COOKIE_BASE, maxAge: 10 * 60 * 1000 });
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'tweet.read tweet.write users.read offline.access',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    res.json({ url: `https://twitter.com/i/oauth2/authorize?${params.toString()}` });
    return;
  }

  // meta (Facebook Page + Instagram Business)
  const appId = process.env['META_APP_ID'];
  if (!appId || !process.env['META_APP_SECRET']) {
    res.status(400).json({
      error: 'META_APP_ID and META_APP_SECRET are not configured in Settings > Secrets.',
    });
    return;
  }
  const { state, nonce } = createOAuthState('meta');
  res.cookie(STATE_COOKIE_NAME, nonce, { ...STATE_COOKIE_BASE, maxAge: 10 * 60 * 1000 });
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    state,
    scope: 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish',
    response_type: 'code',
  });
  res.json({ url: `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
  const oauthError = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  const consumed = consumeOAuthState(state, stateNonce);
  if (oauthError || !code || !consumed) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, consumed?.provider, oauthError || 'Invalid or expired OAuth state'));
    return;
  }

  const { provider, codeVerifier } = consumed;
  const redirectUri = getRedirectUri('/auth/callback');
  const sid = getOrCreateSessionId(req, res);

  try {
    if (provider === 'youtube') {
      const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          client_id: process.env['YOUTUBE_CLIENT_ID'] || '',
          client_secret: process.env['YOUTUBE_CLIENT_SECRET'] || '',
        }),
      });
      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || 'YouTube token exchange failed');
      }

      const chResp = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
        { headers: { Authorization: `Bearer ${tokenData.access_token}` } },
      );
      const chData = (await chResp.json().catch(() => ({}))) as {
        items?: Array<{ id?: string; snippet?: { title?: string } }>;
      };
      const ch = chData.items?.[0];

      saveSocialConnection(sid, {
        provider: 'youtube',
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        accountId: ch?.id || 'youtube',
        accountName: ch?.snippet?.title || 'YouTube Channel',
        connectedAt: Date.now(),
        expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true, 'youtube'));
      return;
    }

    if (provider === 'linkedin') {
      const tokenResp = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          client_id: process.env['LINKEDIN_CLIENT_ID'] || '',
          client_secret: process.env['LINKEDIN_CLIENT_SECRET'] || '',
        }),
      });
      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        expires_in?: number;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || 'LinkedIn token exchange failed');
      }

      const meResp = await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const me = (await meResp.json()) as { sub?: string; name?: string };
      if (!meResp.ok || !me.sub) {
        throw new Error('Unable to read LinkedIn profile info');
      }

      saveSocialConnection(sid, {
        provider: 'linkedin',
        accessToken: tokenData.access_token,
        accountId: me.sub,
        accountName: me.name || 'LinkedIn Account',
        connectedAt: Date.now(),
        expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true, 'linkedin'));
      return;
    }

    if (provider === 'x') {
      const basicAuth = Buffer.from(
        `${process.env['X_CLIENT_ID'] || ''}:${process.env['X_CLIENT_SECRET'] || ''}`,
      ).toString('base64');
      const tokenResp = await fetch('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          code_verifier: codeVerifier || '',
        }),
      });
      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || 'X token exchange failed');
      }

      const meResp = await fetch('https://api.twitter.com/2/users/me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const me = (await meResp.json()) as { data?: { id?: string; username?: string; name?: string } };
      saveSocialConnection(sid, {
        provider: 'x',
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        accountId: me.data?.id || '',
        accountName: me.data?.username ? `@${me.data.username}` : me.data?.name || 'X Account',
        connectedAt: Date.now(),
        expiresAt: Date.now() + (tokenData.expires_in || 7200) * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true, 'x'));
      return;
    }

    // meta (Facebook Page + Instagram Business)
    const tokenParams = new URLSearchParams({
      client_id: process.env['META_APP_ID'] || '',
      client_secret: process.env['META_APP_SECRET'] || '',
      redirect_uri: redirectUri,
      code,
    });
    const tokenResp = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token?${tokenParams.toString()}`,
    );
    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: { message?: string };
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error?.message || 'Meta token exchange failed');
    }

    const pagesResp = await fetch(
      'https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account',
      { headers: { Authorization: `Bearer ${tokenData.access_token}` } },
    );
    const pagesData = (await pagesResp.json()) as {
      data?: Array<{
        id: string;
        name: string;
        access_token: string;
        instagram_business_account?: { id: string };
      }>;
    };
    const firstPage = pagesData.data?.[0];

    saveSocialConnection(sid, {
      provider: 'meta',
      accessToken: tokenData.access_token,
      accountId: firstPage?.id || 'meta',
      accountName: firstPage?.name || 'Meta Account',
      pageId: firstPage?.id,
      pageName: firstPage?.name,
      pageAccessToken: firstPage?.access_token,
      igUserId: firstPage?.instagram_business_account?.id,
      connectedAt: Date.now(),
      expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true, 'meta'));
  } catch (err) {
    console.error('OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, provider, 'Token exchange failed'));
  }
});

app.post('/api/social/disconnect', requireAuth, integrationLimiter, (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers['x-forwarded-host'] || req.headers.host)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const provider =
    req.body && typeof req.body.provider === 'string' ? req.body.provider : undefined;
  if (
    provider === 'youtube' ||
    provider === 'linkedin' ||
    provider === 'x' ||
    provider === 'meta'
  ) {
    removeSocialConnection(sid, provider);
  } else {
    removeSocialConnection(sid);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  }
  res.json({ ok: true });
});

// --- Direct Social Media Auto-Publisher (OAuth APIs only — zero Zapier/Make.com) ---
const PublishSocialSchema = z.object({
  platform: z.enum(['instagram', 'linkedin', 'facebook', 'x', 'tiktok', 'youtube']),
  caption: z.string().min(1).max(3500),
  hashtags: z.string().max(500).optional().default(''),
  flyerHeadline: z.string().max(160).optional().default(''),
  serviceTag: z.string().max(120).optional().default(''),
  scheduledFor: z.string().max(40).optional().default(''),
  flyerBase64Png: z.string().max(6_500_000).optional().default(''),
  brandName: z.string().max(120).optional().default('RuffNeck Entertainment'),
  website: z.string().max(240).optional().default('https://ruffneck-entertainment.vercel.app'),
  whatsapp: z.string().max(60).optional().default('+234 803 380 7856'),
});

app.post('/api/social/publish', requireAuth, integrationLimiter, async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers['x-forwarded-host'] || req.headers.host)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const parsed = PublishSocialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid publish payload.' });
    return;
  }

  const d = parsed.data;
  const fullText = [d.caption.trim(), d.hashtags.trim()].filter(Boolean).join('\n\n');
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const conns = getSocialConnections(sid);
  const pngRawBase64 = d.flyerBase64Png.replace(/^data:image\/png;base64,/, '');
  const pngBuffer = pngRawBase64 ? Buffer.from(pngRawBase64, 'base64') : null;

  try {

    // 1. Direct LinkedIn Auto-Publish (with Flyer PNG upload)
    if (d.platform === 'linkedin' && conns.linkedin) {
      const li = conns.linkedin;
      let assetUrn: string | undefined;

      if (pngBuffer && pngBuffer.length > 0) {
        const regResp = await fetch('https://api.linkedin.com/v2/assets?action=registerUpload', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${li.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            registerUploadRequest: {
              recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
              owner: `urn:li:person:${li.accountId}`,
              serviceRelationships: [
                { relationshipType: 'OWNER', identifier: 'urn:li:userGeneratedContent' },
              ],
            },
          }),
        });
        const regData = (await regResp.json()) as {
          value?: {
            asset?: string;
            uploadMechanism?: {
              'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'?: {
                uploadUrl?: string;
              };
            };
          };
        };
        const uploadUrl =
          regData.value?.uploadMechanism?.[
            'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'
          ]?.uploadUrl;
        if (regResp.ok && uploadUrl && regData.value?.asset) {
          const putResp = await fetch(uploadUrl, {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${li.accessToken}`,
              'Content-Type': 'image/png',
            },
            body: pngBuffer,
          });
          if (putResp.ok) assetUrn = regData.value.asset;
        }
      }

      const shareContent: Record<string, unknown> = {
        shareCommentary: { text: fullText.slice(0, 2950) },
        shareMediaCategory: assetUrn ? 'IMAGE' : 'NONE',
      };
      if (assetUrn) {
        shareContent.media = [
          {
            status: 'READY',
            media: assetUrn,
            title: { text: d.flyerHeadline || d.brandName },
          },
        ];
      }

      const postResp = await fetch('https://api.linkedin.com/v2/ugcPosts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${li.accessToken}`,
          'Content-Type': 'application/json',
          'X-Restli-Protocol-Version': '2.0.0',
        },
        body: JSON.stringify({
          author: `urn:li:person:${li.accountId}`,
          lifecycleState: 'PUBLISHED',
          specificContent: { 'com.linkedin.ugc.ShareContent': shareContent },
          visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
        }),
      });
      const postData = (await postResp.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!postResp.ok) {
        throw new Error(postData.message || `LinkedIn publish failed (HTTP ${postResp.status})`);
      }
      const postUrl = postData.id ? `https://www.linkedin.com/feed/update/${postData.id}/` : '';
      res.json({
        ok: true,
        via: 'LinkedIn API',
        postUrl,
        message: assetUrn ? 'Published text + flyer PNG to LinkedIn.' : 'Published post to LinkedIn.',
      });
      return;
    }

    // 2. Direct X (Twitter) Auto-Publish (with auto token refresh)
    if (d.platform === 'x' && conns.x) {
      const xToken = await ensureFreshAccessToken(sid, conns.x);
      const tweetText = fullText.length > 278 ? `${fullText.slice(0, 275)}...` : fullText;
      const resp = await fetch('https://api.twitter.com/2/tweets', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${xToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: tweetText }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        data?: { id?: string };
        detail?: string;
        title?: string;
      };
      if (!resp.ok || !data.data?.id) {
        throw new Error(data.detail || data.title || `X publish failed (HTTP ${resp.status})`);
      }
      res.json({
        ok: true,
        via: 'X API v2',
        postUrl: `https://x.com/i/web/status/${data.data.id}`,
        message: 'Published directly to X.',
      });
      return;
    }

    // 3. Direct Facebook Page Auto-Publish (with Flyer PNG upload)
    if (d.platform === 'facebook' && conns.meta?.pageId && conns.meta.pageAccessToken) {
      const pageId = conns.meta.pageId;
      const pageToken = conns.meta.pageAccessToken;

      if (pngBuffer && pngBuffer.length > 0) {
        const form = new FormData();
        form.append('message', fullText);
        form.append('access_token', pageToken);
        form.append('source', new Blob([pngBuffer], { type: 'image/png' }), 'flyer.png');
        const fbResp = await fetch(`https://graph.facebook.com/v21.0/${pageId}/photos`, {
          method: 'POST',
          body: form,
        });
        const fbData = (await fbResp.json()) as {
          id?: string;
          post_id?: string;
          error?: { message?: string };
        };
        if (!fbResp.ok || (!fbData.id && !fbData.post_id)) {
          throw new Error(fbData.error?.message || 'Facebook Page photo publish failed');
        }
        const postId = fbData.post_id || fbData.id;
        res.json({
          ok: true,
          via: 'Facebook Graph API',
          postUrl: postId ? `https://facebook.com/${postId}` : '',
          message: 'Published flyer PNG + caption to your Facebook Page.',
        });
        return;
      }

      const fbResp = await fetch(`https://graph.facebook.com/v21.0/${pageId}/feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ message: fullText, access_token: pageToken }),
      });
      const fbData = (await fbResp.json()) as { id?: string; error?: { message?: string } };
      if (!fbResp.ok || !fbData.id) {
        throw new Error(fbData.error?.message || 'Facebook Page feed publish failed');
      }
      res.json({
        ok: true,
        via: 'Facebook Graph API',
        postUrl: `https://facebook.com/${fbData.id}`,
        message: 'Published post to your Facebook Page.',
      });
      return;
    }

    if (d.platform === 'instagram') {
      res.status(409).json({
        error:
          'Meta requires a publicly hosted image URL for direct Instagram publishing. Download the 1080px flyer PNG to post on Instagram, or publish directly to your Facebook Page, LinkedIn, X, or YouTube.',
      });
      return;
    }

    res.status(409).json({
      error: `No active direct connection for ${d.platform}. Connect ${
        d.platform === 'facebook'
          ? 'Meta (Facebook Page)'
          : d.platform === 'linkedin'
            ? 'LinkedIn'
            : d.platform === 'x'
              ? 'X'
              : d.platform === 'youtube'
                ? 'YouTube in Video & YouTube Studio'
                : 'the supported direct platform account'
      } above to publish automatically.`,
    });
  } catch (err) {
    console.error('Error in /api/social/publish:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Endpoint 8: Paid Ads Campaign Generator ---
const AdsSchema = z.object({
  serviceFocus: z.string().min(2).max(160),
  platform: z.enum(['google', 'meta', 'linkedin', 'tiktok']),
  targetMarket: z.string().max(160).optional().default('Nigeria & Global Remote'),
  budgetLabel: z.string().max(80).optional().default('₦50,000 / week'),
  objective: z.string().max(180).optional().default('WhatsApp inquiries & direct bookings'),
  brandName: z.string().max(120).optional().default('RuffNeck Entertainment'),
  websiteUrl: z.string().max(240).optional().default('https://ruffneck-entertainment.vercel.app'),
  whatsapp: z.string().max(60).optional().default('+234 803 380 7856'),
});

app.post('/api/ai/ads', async (req: Request, res: Response) => {
  const parsed = AdsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid service to advertise.' });
    return;
  }
  const d = parsed.data;
  try {
    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: [
        `Act as a senior Paid Acquisition Strategist for ${d.brandName} (${d.websiteUrl} | WhatsApp ${d.whatsapp}).`,
        `Create a high-converting ${d.platform.toUpperCase()} paid ad campaign promoting: "${d.serviceFocus}".`,
        `- Target Market: ${d.targetMarket}`,
        `- Budget: ${d.budgetLabel}`,
        `- Conversion Goal: ${d.objective}`,
        '',
        'Deliver crisp, policy-compliant, ready-to-paste ad variations with zero fake statistics or guaranteed income claims.',
        'Include: 3 punchy headlines, 2 descriptions/primary texts, video/visual hook script, exact audience targeting interests/roles, keyword list (for Google/search), negative keywords, recommended CTA button, and daily budget split advice.',
      ].join('\n'),
      system_instruction:
        'You are a performance marketing director specializing in Meta, Google Search, LinkedIn, and TikTok ads for digital services and SMEs in Africa and globally.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            campaignName: { type: 'string' },
            headlines: { type: 'array', items: { type: 'string' } },
            descriptions: { type: 'array', items: { type: 'string' } },
            primaryText: { type: 'string' },
            creativeHook: { type: 'string' },
            videoScript: { type: 'string' },
            audienceTargeting: { type: 'array', items: { type: 'string' } },
            keywords: { type: 'array', items: { type: 'string' } },
            negativeKeywords: { type: 'array', items: { type: 'string' } },
            ctaButton: { type: 'string' },
            budgetAdvice: { type: 'string' },
          },
          required: [
            'campaignName',
            'headlines',
            'descriptions',
            'primaryText',
            'creativeHook',
            'videoScript',
            'audienceTargeting',
            'keywords',
            'negativeKeywords',
            'ctaButton',
            'budgetAdvice',
          ],
        },
      },
      store: false,
    });

    res.json(JSON.parse((interaction.output_text ?? '{}').trim()));
  } catch (err) {
    console.error('Error in /api/ai/ads:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Endpoint 9: SEO & AEO (Answer Engine Optimization) Engine ---
const SeoAeoSchema = z.object({
  mode: z.enum(['seo', 'aeo']),
  serviceFocus: z.string().min(2).max(160),
  targetMarket: z.string().max(160).optional().default('Kano, Nigeria & Global'),
  brandName: z.string().max(120).optional().default('RuffNeck Entertainment'),
  websiteUrl: z.string().max(240).optional().default('https://ruffneck-entertainment.vercel.app'),
  whatsapp: z.string().max(60).optional().default('+234 803 380 7856'),
  email: z.string().max(120).optional().default('ruffneckhassan@gmail.com'),
  brandPitch: z.string().max(800).optional().default(''),
});

app.post('/api/ai/seo-aeo', async (req: Request, res: Response) => {
  const parsed = SeoAeoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid service keyword for SEO/AEO.' });
    return;
  }
  const d = parsed.data;
  try {
    const ai = getAiClient();

    if (d.mode === 'seo') {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: [
          `Act as a technical SEO strategist for ${d.brandName} (${d.websiteUrl}).`,
          `Use Google Search to inspect real search demand and phrasing for "${d.serviceFocus}" in "${d.targetMarket}".`,
          d.brandPitch ? `Brand overview: ${d.brandPitch}` : '',
          `Contact CTA: WhatsApp ${d.whatsapp} · Email ${d.email}`,
          '',
          'Return ONLY a valid JSON object matching this schema:',
          '{',
          '  "metaTitle": "30-60 character branded SEO title",',
          '  "metaDescription": "120-160 character compelling meta description with CTA",',
          '  "h1": "Primary page headline targeting the main keyword",',
          '  "slug": "kebab-case-url-slug",',
          '  "keywords": { "primary": ["..."], "local": ["..."], "longTail": ["..."] },',
          '  "htmlMetaSnippet": "<title>...</title>\\n<meta ... />\\n<meta property=\\"og:...\\" />",',
          '  "articleMarkdown": "700-1000 word SEO-optimized landing page / blog post with H2/H3 headings, scannable bullets, and WhatsApp CTA",',
          '  "onPageChecklist": ["Specific actionable SEO step 1", "..."]',
          '}',
        ]
          .filter(Boolean)
          .join('\n'),
        tools: [{ type: 'google_search' }],
        system_instruction:
          'You are a technical SEO architect. Return strictly valid JSON with practical, search-grounded keyword strategy and clean ready-to-publish copy.',
        store: false,
      });

      const sources = extractSources(interaction.steps);
      const result = extractJsonObject(interaction.output_text ?? '');
      res.json({ result, sources });
      return;
    }

    // mode === 'aeo' (Answer Engine Optimization for ChatGPT, Perplexity, Gemini, Google AI Overviews)
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: [
        `Act as an AEO (Answer Engine Optimization) specialist so AI assistants (ChatGPT, Perplexity, Gemini, Google AI Overviews) accurately recommend ${d.brandName} (${d.websiteUrl}).`,
        `Focus service: "${d.serviceFocus}" | Market: "${d.targetMarket}"`,
        `Verified brand facts: ${d.brandName}, founded 2022 by Zakariya Hassan, CAC 3770977, SMEDAN registered, Kano Nigeria serving Africa & Global, WhatsApp ${d.whatsapp}, Email ${d.email}.`,
        d.brandPitch ? `Core offer: ${d.brandPitch}` : '',
        '',
        'Use Google Search to check the exact questions buyers ask AI engines about this service.',
        'Return ONLY a valid JSON object matching:',
        '{',
        '  "targetPrompts": ["Exact natural-language question users ask ChatGPT/Perplexity/Google", "..."],',
        '  "directAnswers": [{ "question": "...", "answer": "Crisp 40-60 word citation-ready answer mentioning RuffNeck Entertainment naturally." }],',
        '  "faqSchemaJsonLd": "Valid standalone <script type=\\"application/ld+json\\">...</script> containing Organization/ProfessionalService + Service + FAQPage schema",',
        '  "llmsTxt": "Clean Markdown /llms.txt file optimized for AI crawlers summarizing RuffNeck Entertainment, services, pricing inquiry CTA, and official links",',
        '  "entityChecklist": ["Exact off-page/entity/directory action 1 (e.g., Google Business Profile, Crunchbase, LinkedIn, etc.)", "..."]',
        '}',
      ]
        .filter(Boolean)
        .join('\n'),
      tools: [{ type: 'google_search' }],
      system_instruction:
        'You are an Answer Engine Optimization (AEO) engineer building citation-ready answers, Schema.org JSON-LD, and llms.txt files. Never fabricate reviews, awards, or stats. Return strict JSON only.',
      store: false,
    });

    const sources = extractSources(interaction.steps);
    const result = extractJsonObject(interaction.output_text ?? '');
    res.json({ result, sources });
  } catch (err) {
    console.error('Error in /api/ai/seo-aeo:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Video Clipping & YouTube Automation Engine (FFmpeg + YouTube Data API v3) ---
const VIDEO_UPLOAD_DIR = path.resolve(os.tmpdir(), 'cadence-video-uploads');
if (!fs.existsSync(VIDEO_UPLOAD_DIR)) {
  fs.mkdirSync(VIDEO_UPLOAD_DIR, { recursive: true });
}

// Reclaim abandoned temporary video uploads older than 1 hour
function cleanupStaleUploads() {
  try {
    const cutoff = Date.now() - 60 * 60 * 1000;
    for (const entry of fs.readdirSync(VIDEO_UPLOAD_DIR)) {
      const full = path.join(VIDEO_UPLOAD_DIR, entry);
      try {
        const st = fs.statSync(full);
        if (st.isFile() && st.mtimeMs < cutoff) fs.unlinkSync(full);
      } catch {
        // Ignore individual file error
      }
    }
  } catch {
    // Ignore directory read error
  }
}
cleanupStaleUploads();
setInterval(cleanupStaleUploads, 30 * 60 * 1000).unref();

const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv']);
const videoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, VIDEO_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ALLOWED_VIDEO_EXTS.has(ext) ? ext : '.mp4';
      cb(null, `${crypto.randomBytes(12).toString('hex')}${safeExt}`);
    },
  }),
  limits: { fileSize: 250 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_VIDEO_EXTS.has(ext)) {
      cb(new Error('Only .mp4, .mov, .webm, or .mkv video files are supported.'));
      return;
    }
    cb(null, true);
  },
});

const officeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

app.get('/api/video/jobs', requireAuth, (_req: Request, res: Response) => {
  res.json({ jobs: listVideoJobs() });
});

app.post('/api/video/clip', requireAuth, videoLimiter, (req: Request, res: Response) => {
  videoUpload.single('video')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || 'Video upload failed.' });
      return;
    }
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please upload a video file (.mp4, .mov, .webm, or .mkv).' });
      return;
    }

    const body = req.body as Record<string, string | undefined>;
    const clipCount = Math.max(1, Math.min(20, Number(body.clipCount || 5) || 5));
    const clipLengthSec = Math.max(5, Math.min(120, Number(body.clipLengthSec || 30) || 30));
    const aspect = body.aspect === 'landscape' ? 'landscape' : 'vertical';
    const burnTitle = body.burnTitle !== 'false';
    const normalizeAudio = body.normalizeAudio !== 'false';
    const topic = String(body.topic || '').slice(0, 160);
    const brandName = String(body.brandName || 'RuffNeck Entertainment').slice(0, 120);

    let ai: GoogleGenAI | null = null;
    try {
      ai = getAiClient();
    } catch {
      ai = null;
    }

    try {
      const job = await processVideoClippingJob({
        sourcePath: file.path,
        originalName: path.basename(file.originalname || 'video.mp4').slice(0, 120),
        topic,
        brandName,
        clipCount,
        clipLengthSec,
        aspect,
        burnTitle,
        normalizeAudio,
        ai,
      });
      res.json({ job });
    } catch (err) {
      try {
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      } catch {
        // Ignore cleanup failure
      }
      console.error('Error in /api/video/clip:', err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
});

app.get('/api/video/jobs/:jobId/clips/:fileName', (req: Request, res: Response) => {
  const filePath = getClipFilePath(req.params.jobId || '', req.params.fileName || '');
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Clip not found or expired.' });
    return;
  }
  const safeName = path.basename(req.params.fileName || 'clip.mp4').replace(/[^a-zA-Z0-9._-]/g, '_');
  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
  res.sendFile(filePath);
});

app.get('/api/video/jobs/:jobId/zip', (req: Request, res: Response) => {
  const jobId = req.params.jobId || '';
  const job = getVideoJob(jobId);
  const jobDir = getJobDir(jobId);
  if (!job || !jobDir || !fs.existsSync(jobDir)) {
    res.status(404).json({ error: 'Video job not found or expired.' });
    return;
  }
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="clips-${jobId.slice(0, 8)}.zip"`);
  const archive = new ZipArchive({ zlib: { level: 5 } });
  archive.on('error', (err: Error) => {
    console.error('Zip archive error:', err);
    if (!res.headersSent) res.status(500).end();
  });
  archive.pipe(res);
  for (const clip of job.clips) {
    const clipPath = getClipFilePath(jobId, clip.fileName);
    if (clipPath && fs.existsSync(clipPath)) {
      archive.file(clipPath, { name: clip.fileName });
    }
  }
  void archive.finalize();
});

const YouTubeUploadSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().max(4800).optional().default(''),
  tags: z.array(z.string().max(40)).max(12).optional().default([]),
  privacyStatus: z.enum(['public', 'unlisted', 'private']).optional().default('public'),
});

app.post('/api/video/jobs/:jobId/clips/:fileName/youtube', requireAuth, videoLimiter, async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers['x-forwarded-host'] || req.headers.host)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const jobId = req.params.jobId || '';
  const fileName = req.params.fileName || '';
  const filePath = getClipFilePath(jobId, fileName);
  const job = getVideoJob(jobId);
  if (!job || !filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Clip not found or expired.' });
    return;
  }

  const parsed = YouTubeUploadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid YouTube metadata.' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const conns = getSocialConnections(sid);
  if (!conns.youtube?.accessToken) {
    res.status(409).json({
      error: 'Connect your YouTube channel first using the Connect YouTube button above.',
    });
    return;
  }

  try {
    const ytToken = await ensureFreshAccessToken(sid, conns.youtube);
    const uploaded = await uploadClipToYouTube({
      accessToken: ytToken,
      filePath,
      title: parsed.data.title,
      description: parsed.data.description,
      tags: parsed.data.tags,
      privacyStatus: parsed.data.privacyStatus,
    });
    const targetClip = job.clips.find((c) => c.fileName === fileName);
    if (targetClip) {
      targetClip.youtubeUrl = uploaded.url;
      targetClip.title = parsed.data.title;
      targetClip.description = parsed.data.description;
      targetClip.tags = parsed.data.tags;
    }
    res.json({ ok: true, videoId: uploaded.videoId, url: uploaded.url });
  } catch (err) {
    console.error('YouTube upload error:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Short Commercial Promo Video from Social Flyer (100% free via local FFmpeg) ---
const PromoFromFlyerSchema = z.object({
  flyerBase64Png: z.string().min(60).max(8_500_000),
  headline: z.string().min(1).max(140),
  subheadline: z.string().max(260).optional().default(''),
  cta: z.string().max(90).optional().default(''),
  brandName: z.string().max(80).optional().default('RuffNeck Entertainment'),
  serviceTag: z.string().max(80).optional().default(''),
  durationSec: z.number().min(5).max(15).optional().default(8),
  aspect: z.enum(['vertical', 'landscape']).optional().default('vertical'),
  includeMusic: z.boolean().optional().default(true),
});

app.post('/api/video/promo-from-flyer', requireAuth, videoLimiter, async (req: Request, res: Response) => {
  const parsed = PromoFromFlyerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid flyer video payload. Ensure a valid PNG flyer and headline are provided.' });
    return;
  }
  const raw = parsed.data.flyerBase64Png.replace(/^data:image\/png;base64,/, '').trim();
  const pngBuffer = Buffer.from(raw, 'base64');
  if (pngBuffer.length > 6 * 1024 * 1024) {
    res.status(400).json({ error: 'Flyer PNG exceeds the 6 MB limit.' });
    return;
  }
  try {
    const { job, clip } = await createPromoVideoFromFlyer({
      pngBuffer,
      headline: parsed.data.headline,
      subheadline: parsed.data.subheadline,
      cta: parsed.data.cta,
      brandName: parsed.data.brandName,
      serviceTag: parsed.data.serviceTag,
      durationSec: parsed.data.durationSec,
      aspect: parsed.data.aspect,
      includeMusic: parsed.data.includeMusic,
    });
    res.json({
      ok: true,
      jobId: job.id,
      fileName: clip.fileName,
      videoUrl: clip.downloadUrl,
      sizeBytes: clip.sizeBytes,
      durationSec: clip.durationSec,
      aspect: job.aspect,
      job,
    });
  } catch (err) {
    console.error('Error in /api/video/promo-from-flyer:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Smart Keyword Auto-Suggestions across all studios ---
const SuggestPresetsSchema = z.object({
  keyword: z.string().min(1).max(120),
  studio: z.enum(['social', 'prospector', 'growth', 'ebook', 'word', 'ppt', 'speech', 'video', 'excel']),
  brandName: z.string().max(100).optional().default('RuffNeck Entertainment'),
});

app.post('/api/ai/suggest-presets', async (req: Request, res: Response) => {
  const parsed = SuggestPresetsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a keyword and studio name.' });
    return;
  }
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
    return;
  }
  const { keyword, studio, brandName } = parsed.data;
  const studioGuidance: Record<typeof studio, string> = {
    social: 'social media campaign angles: label=short service angle, value=specific service/topic focus, secondary=campaign goal (e.g. WhatsApp bookings, lead magnet, awareness), audience=target buyer segment.',
    prospector: 'buyer-intent search keywords: label=short search name, value=exact high-intent keyword people type when needing the service, secondary=location focus, audience=ideal customer profile.',
    growth: 'paid ads & SEO/AEO targets: label=campaign focus, value=service/keyword focus, secondary=conversion objective, audience=target market.',
    ebook: 'commercial digital eBook concepts: label=short catchy title, value=full commercial eBook title, secondary=recommended Naira/USD price angle, audience=target readers.',
    word: 'executive Word documents: label=short doc name, value=full professional report/proposal title, secondary=document type (e.g. Proposal, SOP Manual, Business Report), audience=target reader.',
    ppt: 'commercial PowerPoint decks: label=short deck name, value=compelling presentation deck title, secondary=slide count or tone angle, audience=target audience.',
    speech: 'keynote & promotional speeches: label=short speech angle, value=speech title/topic, secondary=occasion (e.g. Keynote, Pitch Event, Webinar), audience=audience type.',
    video: 'YouTube Shorts & promo video series: label=short hook idea, value=punchy video series topic/title, secondary=hook style, audience=target viewers.',
    excel: 'Excel dashboard analysis goals: label=short analysis angle, value=specific dashboard goal/KPI question, secondary=focus metric, audience=decision makers.',
  };
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        `Generate 5 sharp, commercial-grade, ready-to-click preset suggestions for the "${studio}" studio of ${brandName}.`,
        `Seed keyword: "${keyword}".`,
        `Studio format: ${studioGuidance[studio]}`,
        'Make them concise, practical, commercially relevant to Nigeria, Africa, and global remote clients. Zero fluff.',
      ].join('\n'),
      system_instruction:
        'You are an expert business strategist and automation architect helping a busy founder pick ready-made campaign options with one click instead of typing.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            suggestions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  value: { type: 'string' },
                  secondary: { type: 'string' },
                  audience: { type: 'string' },
                },
                required: ['label', 'value', 'secondary', 'audience'],
              },
            },
          },
          required: ['suggestions'],
        },
      },
      store: false,
    });
    const out = JSON.parse((interaction.output_text ?? '{}').trim()) as {
      suggestions?: Array<{ label: string; value: string; secondary: string; audience: string }>;
    };
    const suggestions = (out.suggestions || [])
      .filter((s) => s && typeof s.label === 'string' && typeof s.value === 'string')
      .slice(0, 6);
    res.json({ suggestions });
  } catch (err) {
    console.error('Error in /api/ai/suggest-presets:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Office, Data Dashboard & Speech Automation Engine ---
app.post('/api/office/excel/analyze', (req: Request, res: Response) => {
  officeUpload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || 'Spreadsheet upload failed.' });
      return;
    }
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please upload an Excel (.xlsx/.xls) or CSV file.' });
      return;
    }
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!['.xlsx', '.xls', '.csv'].includes(ext)) {
      res.status(400).json({ error: 'Unsupported file type. Upload .xlsx, .xls, or .csv.' });
      return;
    }
    try {
      const body = req.body as Record<string, string | undefined>;
      const preferredSheet = String(body.sheetName || '').trim().slice(0, 120) || undefined;
      const summary = parseSpreadsheetBuffer(file.buffer, file.originalname, preferredSheet);
      const ai = getAiClient();
      const goalNote = String(body.goalNote || '').slice(0, 400);
      const { result, rawRows } = await buildExcelDashboardWithAi(ai, summary, goalNote);
      res.json({ dashboard: result, rawRows: rawRows.slice(0, 500) });
    } catch (err) {
      console.error('Error in /api/office/excel/analyze:', err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
});

const ExcelExportSchema = z.object({
  dashboard: z.object({
    dashboardTitle: z.string().min(1).max(200),
    executiveSummary: z.string().max(4000).default(''),
    kpis: z
      .array(
        z.object({
          label: z.string().max(120),
          value: z.string().max(120),
          note: z.string().max(300),
        }),
      )
      .max(12)
      .default([]),
    chartData: z.object({
      title: z.string().max(160),
      xKey: z.string().max(100),
      yKey: z.string().max(100),
      points: z.array(z.object({ label: z.string().max(100), value: z.number() })).max(30),
    }),
    detailedBreakdown: z
      .array(z.object({ heading: z.string().max(160), explanation: z.string().max(2000) }))
      .max(12)
      .default([]),
    recommendations: z.array(z.string().max(600)).max(12).default([]),
    stats: z
      .array(
        z.object({
          column: z.string().max(120),
          count: z.number(),
          sum: z.number(),
          avg: z.number(),
          min: z.number(),
          max: z.number(),
        }),
      )
      .max(20)
      .default([]),
    categories: z
      .array(
        z.object({
          column: z.string().max(120),
          topValues: z
            .array(z.object({ label: z.string().max(120), count: z.number(), sharePct: z.number() }))
            .max(15),
        }),
      )
      .max(10)
      .default([]),
    columns: z.array(z.string().max(120)).max(30).default([]),
    totalRows: z.number().int().min(0).max(1_000_000).default(0),
    sheetNames: z.array(z.string().max(120)).max(30).default([]),
    sampleRows: z.array(z.record(z.string(), z.union([z.string(), z.number()]))).max(30).default([]),
  }),
  rawRows: z.array(z.record(z.string(), z.union([z.string(), z.number()]))).max(500).optional(),
});

app.post('/api/office/excel/export', (req: Request, res: Response) => {
  const parsed = ExcelExportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid or missing dashboard data to export.' });
    return;
  }
  try {
    const buf = buildExcelWorkbookBuffer(
      parsed.data.dashboard as ExcelDashboardResult,
      parsed.data.rawRows || [],
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename="dashboard-analysis.xlsx"');
    res.send(buf);
  } catch (err) {
    console.error('Error in /api/office/excel/export:', err);
    res.status(500).json({ error: 'Could not build Excel workbook.' });
  }
});

app.post('/api/office/word/generate', (req: Request, res: Response) => {
  officeUpload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || 'Document upload failed.' });
      return;
    }
    const body = req.body as Record<string, string | undefined>;
    const topic = String(body.topic || '').trim().slice(0, 200);
    if (topic.length < 2 && !req.file) {
      res.status(400).json({ error: 'Enter a document topic or upload a .docx file.' });
      return;
    }
    try {
      let sourceText = String(body.sourceText || '').slice(0, 12000);
      if (req.file) {
        const ext = path.extname(req.file.originalname || '').toLowerCase();
        if (ext === '.docx') {
          sourceText = await extractWordTextFromBuffer(req.file.buffer);
        } else if (ext === '.txt' || ext === '.md') {
          sourceText = req.file.buffer.toString('utf8').slice(0, 12000);
        }
      }
      const ai = getAiClient();
      const docData = await generateWordDocWithAi(ai, {
        topic: topic || req.file?.originalname || 'Business Report',
        docType: String(body.docType || 'Business Report').slice(0, 80),
        audience: String(body.audience || 'Executives & Clients').slice(0, 160),
        sourceText,
        brandName: String(body.brandName || 'RuffNeck Entertainment').slice(0, 120),
      });
      res.json({ document: docData });
    } catch (err) {
      console.error('Error in /api/office/word/generate:', err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
});

const WordExportSchema = z.object({
  brandName: z.string().max(120).optional().default('RuffNeck Entertainment'),
  document: z.object({
    title: z.string().min(1).max(240),
    subtitle: z.string().max(300).default(''),
    documentType: z.string().max(100).default('Report'),
    executiveSummary: z.string().max(4000).default(''),
    sections: z
      .array(
        z.object({
          heading: z.string().max(200),
          body: z.string().max(16000),
          bullets: z.array(z.string().max(600)).max(25).default([]),
        }),
      )
      .max(20),
    conclusion: z.string().max(3000).default(''),
  }),
});

app.post('/api/office/word/export', async (req: Request, res: Response) => {
  const parsed = WordExportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid or missing document data to export.' });
    return;
  }
  try {
    const buf = await buildWordDocBuffer(
      parsed.data.document as OfficeDocResult,
      parsed.data.brandName,
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    res.setHeader('Content-Disposition', 'attachment; filename="commercial-document.docx"');
    res.send(buf);
  } catch (err) {
    console.error('Error in /api/office/word/export:', err);
    res.status(500).json({ error: 'Could not build Word document.' });
  }
});

const PptGenerateSchema = z.object({
  topic: z.string().min(2).max(200),
  slideCount: z.number().int().min(4).max(14).optional().default(8),
  audience: z.string().max(180).optional().default('Clients & Decision Makers'),
  sourceText: z.string().max(12000).optional().default(''),
  brandName: z.string().max(120).optional().default('RuffNeck Entertainment'),
  author: z.string().max(120).optional().default('Zakariya Hassan'),
});

app.post('/api/office/ppt/generate', async (req: Request, res: Response) => {
  const parsed = PptGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a presentation topic.' });
    return;
  }
  try {
    const ai = getAiClient();
    const deck = await generatePresentationWithAi(ai, parsed.data);
    res.json({ deck });
  } catch (err) {
    console.error('Error in /api/office/ppt/generate:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

const PptExportSchema = z.object({
  deck: z.object({
    title: z.string().min(1).max(240),
    subtitle: z.string().max(300).default(''),
    author: z.string().max(120).default('Zakariya Hassan'),
    brandName: z.string().max(120).default('RuffNeck Entertainment'),
    slides: z
      .array(
        z.object({
          slideNumber: z.number().int().min(1).max(30),
          title: z.string().max(200),
          bullets: z.array(z.string().max(400)).max(12),
          kpiLabel: z.string().max(80).optional(),
          kpiValue: z.string().max(80).optional(),
          speakerNotes: z.string().max(2000).default(''),
        }),
      )
      .min(1)
      .max(20),
  }),
});

app.post('/api/office/ppt/export', async (req: Request, res: Response) => {
  const parsed = PptExportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid or missing presentation slides to export.' });
    return;
  }
  try {
    const buf = await buildPptxDeckBuffer(parsed.data.deck as PresentationResult);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    );
    res.setHeader('Content-Disposition', 'attachment; filename="presentation-deck.pptx"');
    res.send(buf);
  } catch (err) {
    console.error('Error in /api/office/ppt/export:', err);
    res.status(500).json({ error: 'Could not build PowerPoint deck.' });
  }
});

const SpeechGenerateSchema = z.object({
  topic: z.string().min(2).max(200),
  occasion: z.string().max(120).optional().default('Keynote / Business Event'),
  audience: z.string().max(180).optional().default('Professionals & Entrepreneurs'),
  tone: z.string().max(80).optional().default('Inspiring & authoritative'),
  durationMinutes: z.number().min(2).max(20).optional().default(5),
  brandName: z.string().max(120).optional().default('RuffNeck Entertainment'),
  speakerName: z.string().max(120).optional().default('Zakariya Hassan'),
});

app.post('/api/office/speech/generate', async (req: Request, res: Response) => {
  const parsed = SpeechGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a speech topic.' });
    return;
  }
  try {
    const ai = getAiClient();
    const speech = await generateSpeechWithAi(ai, parsed.data);
    res.json({ speech });
  } catch (err) {
    console.error('Error in /api/office/speech/generate:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Dev / Static Server Mounting ---
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  startBackgroundScheduler(async (job) => {
    const conns = getSocialConnections(job.sessionId);
    if (job.platform === 'linkedin') {
      const conn = conns.linkedin;
      if (!conn) throw new Error('LinkedIn account is not connected.');
      const accessToken = await ensureFreshAccessToken(job.sessionId, conn);
      const resp = await fetch('https://api.linkedin.com/v2/ugcPosts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Restli-Protocol-Version': '2.0.0',
        },
        body: JSON.stringify({
          author: `urn:li:person:${conn.accountId}`,
          lifecycleState: 'PUBLISHED',
          specificContent: {
            'com.linkedin.ugc.ShareContent': {
              shareCommentary: { text: job.caption },
              shareMediaCategory: 'NONE',
            },
          },
          visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
        }),
      });
      if (!resp.ok) throw new Error(`LinkedIn publish failed (HTTP ${resp.status}).`);
      const id = resp.headers.get('x-restli-id') || '';
      return { url: id ? `https://www.linkedin.com/feed/update/${id}` : undefined };
    }
    if (job.platform === 'x') {
      const conn = conns.x;
      if (!conn) throw new Error('X account is not connected.');
      const accessToken = await ensureFreshAccessToken(job.sessionId, conn);
      const resp = await fetch('https://api.twitter.com/2/tweets', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: job.caption.slice(0, 280) }),
      });
      const json = (await resp.json().catch(() => ({}))) as { data?: { id?: string } };
      if (!resp.ok) throw new Error(`X publish failed (HTTP ${resp.status}).`);
      return { url: json.data?.id ? `https://x.com/i/web/status/${json.data.id}` : undefined };
    }
    if (job.platform === 'facebook') {
      const conn = conns.meta;
      if (!conn?.pageId || !conn?.pageAccessToken) {
        throw new Error('Meta Facebook Page is not connected.');
      }
      const resp = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(conn.pageId)}/feed`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: job.caption,
            access_token: conn.pageAccessToken,
          }),
        },
      );
      const json = (await resp.json().catch(() => ({}))) as { id?: string };
      if (!resp.ok) throw new Error(`Facebook publish failed (HTTP ${resp.status}).`);
      return { url: json.id ? `https://facebook.com/${json.id}` : undefined };
    }
    throw new Error('Direct scheduled publishing for Instagram requires a publicly hosted image URL.');
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RuffNeck Entertainment App server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
