import { apiFetch } from '../apiClient';
import { useEffect, useMemo, useState } from 'react';
import {
  Megaphone,
  Search,
  Sparkles,
  Loader2,
  Copy,
  Check,
  Download,
  Trash2,
  AlertCircle,
  ExternalLink,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import {
  RUFFNECK_BRAND,
  RUFFNECK_SERVICE_CATALOG,
  type RuffNeckServiceItem,
} from '../brand';
import type {
  GrowthAsset,
  GrowthAssetType,
  SocialPost,
  UserProfile,
} from '../types';
import { capitalize, formatShortDate } from '../utils';
import { SmartSuggestBar } from './SmartSuggestBar';

interface GrowthStudioViewProps {
  assets: GrowthAsset[];
  profile: UserProfile | null;
  initialService?: { service: RuffNeckServiceItem; nonce: number } | null;
  onCreateAsset: (
    data: Omit<GrowthAsset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string>;
  onDeleteAsset: (id: string) => Promise<void>;
  onSendAdToSocial: (
    post: Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
}

interface AdsPayload {
  campaignName?: string;
  headlines?: string[];
  descriptions?: string[];
  primaryText?: string;
  creativeHook?: string;
  videoScript?: string;
  audienceTargeting?: string[];
  keywords?: string[];
  negativeKeywords?: string[];
  ctaButton?: string;
  budgetAdvice?: string;
}

interface SeoPayload {
  metaTitle?: string;
  metaDescription?: string;
  h1?: string;
  slug?: string;
  keywords?: {
    primary?: string[];
    local?: string[];
    longTail?: string[];
  };
  htmlMetaSnippet?: string;
  articleMarkdown?: string;
  onPageChecklist?: string[];
}

interface AeoPayload {
  targetPrompts?: string[];
  directAnswers?: Array<{ question: string; answer: string }>;
  faqSchemaJsonLd?: string;
  llmsTxt?: string;
  entityChecklist?: string[];
}

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const FLAGSHIP_SEO_IDS = ['data-management', 'business-intelligence', 'ai-content'] as const;

const SEO_READINESS_CHECKS = [
  { label: 'Meta Title (56 chars)', detail: 'Optimal 30–60 char SERP snippet' },
  { label: 'Meta Description (150 chars)', detail: 'Optimal 120–160 char click-through copy' },
  { label: 'OpenGraph 16:9 Image Card', detail: 'Custom /og-image.jpg for LinkedIn, X, WhatsApp' },
  { label: 'Schema.org @graph JSON-LD', detail: 'Organization, WebSite, SoftwareApp, FAQ & Breadcrumbs' },
  { label: 'AI Crawlers in robots.txt', detail: 'GPTBot, OAI-SearchBot, PerplexityBot, ClaudeBot' },
  { label: 'sitemap.xml + /llms-full.txt', detail: 'All 8 live platforms & 12 services indexed' },
] as const;

function buildPortableSeoHeadSnippet(brandName: string, websiteUrl: string, founderName: string): string {
  return `<title>${brandName} — AI, Data Science, BI & Creative Ecosystem</title>
<meta name="description" content="Build with ${brandName}: Data Science, Business Intelligence, Creative Services, AI automation, and 8 live SaaS, EdTech & 3D gaming platforms." />
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
<meta name="author" content="${founderName} — ${brandName}" />
<link rel="canonical" href="${websiteUrl}/" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${brandName} — AI, Data Science, BI & Creative Ecosystem" />
<meta property="og:description" content="Data Science & Analysis, Business Intelligence, Creative Services, AI automation, and 8 live platforms." />
<meta name="twitter:card" content="summary_large_image" />
<link rel="alternate" type="text/plain" href="/llms.txt" title="LLMs.txt summary" />
<link rel="alternate" type="text/plain" href="/llms-full.txt" title="LLMs-full.txt reference" />`;
}

export function GrowthStudioView({
  assets,
  profile,
  initialService,
  onCreateAsset,
  onDeleteAsset,
  onSendAdToSocial,
}: GrowthStudioViewProps) {
  const [mode, setMode] = useState<GrowthAssetType>('seo');
  const [serviceFocus, setServiceFocus] = useState('Data Science & Analysis');
  const [targetMarket, setTargetMarket] = useState('Nigeria, Africa & Global Remote');
  const [adPlatform, setAdPlatform] = useState<'google' | 'meta' | 'linkedin' | 'tiktok'>('linkedin');
  const [budgetLabel, setBudgetLabel] = useState('₦50,000 / week');
  const [objective, setObjective] = useState('Qualified inquiries for Data Science, BI & Creative projects');

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(assets[0]?.id || null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!initialService) return;
    setServiceFocus(initialService.service.name);
    setObjective(initialService.service.adObjective);
    setNotice(`Loaded "${initialService.service.name}" — pick Paid Ads, SEO, or AEO and click Generate.`);
  }, [initialService?.nonce]);

  const brandName = profile?.companyName || RUFFNECK_BRAND.brandName;
  const websiteUrl = profile?.websiteUrl || RUFFNECK_BRAND.websiteUrl;
  const whatsapp = profile?.whatsappNumber || RUFFNECK_BRAND.whatsappDisplay;
  const email = RUFFNECK_BRAND.email;
  const brandPitch = profile?.valuePitch || RUFFNECK_BRAND.defaultPitch;

  const filteredAssets = useMemo(
    () =>
      [...assets]
        .filter((a) => a.assetType === mode)
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
    [assets, mode],
  );

  const activeAsset = useMemo(
    () =>
      filteredAssets.find((a) => a.id === selectedId) || filteredAssets[0] || null,
    [filteredAssets, selectedId],
  );

  const parsedPayload = useMemo(() => {
    if (!activeAsset) return null;
    try {
      return JSON.parse(activeAsset.contentJson) as Record<string, unknown>;
    } catch {
      return null;
    }
  }, [activeAsset]);

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceFocus.trim()) return;
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'ads') {
        const res = await apiFetch('/api/ai/ads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            serviceFocus: serviceFocus.trim(),
            platform: adPlatform,
            targetMarket: targetMarket.trim(),
            budgetLabel: budgetLabel.trim(),
            objective: objective.trim(),
            brandName,
            websiteUrl,
            whatsapp,
          }),
        });
        const data = (await res.json()) as AdsPayload & { error?: string };
        if (!res.ok) throw new Error(data.error || 'Unable to generate ad campaign.');
        const id = await onCreateAsset({
          assetType: 'ads',
          title: data.campaignName || `${capitalize(adPlatform)} Ads — ${serviceFocus}`,
          serviceFocus: serviceFocus.trim(),
          channel: adPlatform,
          targetMarket: targetMarket.trim(),
          contentJson: JSON.stringify(data).slice(0, 23800),
        });
        setSelectedId(id);
        setNotice('Saved ready-to-launch ad campaign.');
        return;
      }

      const res = await apiFetch('/api/ai/seo-aeo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          serviceFocus: serviceFocus.trim(),
          targetMarket: targetMarket.trim(),
          brandName,
          websiteUrl,
          whatsapp,
          email,
          brandPitch,
        }),
      });
      const payload = (await res.json()) as {
        result?: SeoPayload & AeoPayload;
        error?: string;
      };
      if (!res.ok || !payload.result) {
        throw new Error(payload.error || `Unable to generate ${mode.toUpperCase()} package.`);
      }
      const id = await onCreateAsset({
        assetType: mode,
        title:
          mode === 'seo'
            ? payload.result.metaTitle || `SEO Pack — ${serviceFocus}`
            : `AEO Answer Kit — ${serviceFocus}`,
        serviceFocus: serviceFocus.trim(),
        channel: mode === 'seo' ? 'search' : 'ai-answers',
        targetMarket: targetMarket.trim(),
        contentJson: JSON.stringify(payload.result).slice(0, 23800),
      });
      setSelectedId(id);
      setNotice(
        mode === 'seo'
          ? 'Generated SEO keywords, meta tags, and landing page copy.'
          : 'Generated AEO answers, Schema.org JSON-LD, and llms.txt.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSendAdToSocial = async (ads: AdsPayload) => {
    const headline = ads.headlines?.[0] || serviceFocus;
    const subheadline = ads.creativeHook || ads.descriptions?.[0] || '';
    const bullets = ads.audienceTargeting || [];
    await onSendAdToSocial({
      platform: adPlatform === 'linkedin' ? 'linkedin' : adPlatform === 'tiktok' ? 'tiktok' : 'instagram',
      serviceTag: activeAsset?.serviceFocus || serviceFocus,
      contentPillar: 'Paid Ad Creative',
      scheduledFor: new Date().toISOString().slice(0, 16),
      caption: ads.primaryText || ads.descriptions?.[0] || headline,
      hashtags: '#RuffNeckEntertainment #DigitalGrowth #NigeriaBusiness #CareerServices',
      flyerHeadline: headline.slice(0, 120),
      flyerSubheadline: subheadline.slice(0, 200),
      flyerPoint1: (bullets[0] || 'Fast professional delivery').slice(0, 120),
      flyerPoint2: (bullets[1] || 'Trusted by SMEs & professionals').slice(0, 120),
      flyerPoint3: (bullets[2] || 'Direct WhatsApp consultation').slice(0, 120),
      flyerCta: (ads.ctaButton || 'Message Us Today').slice(0, 48),
      flyerTheme: 'ruffneck_navy',
      flyerAspect: 'square',
      status: 'ready',
    });
    setNotice('Sent ad creative to Social Studio as a flyer post.');
  };

  const adsData = mode === 'ads' ? (parsedPayload as AdsPayload | null) : null;
  const seoData = mode === 'seo' ? (parsedPayload as SeoPayload | null) : null;
  const aeoData = mode === 'aeo' ? (parsedPayload as AeoPayload | null) : null;

  const flagshipServices = useMemo(
    () =>
      FLAGSHIP_SEO_IDS.map((id) => RUFFNECK_SERVICE_CATALOG.find((s) => s.id === id)).filter(
        (s): s is RuffNeckServiceItem => Boolean(s),
      ),
    [],
  );

  return (
    <div className="space-y-6 animate-view-in">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Ads, SEO &amp; AEO Search Hub
          </h1>
          <p className="mt-1 text-sm text-[#475569] max-w-[70ch]">
            Rank {brandName} for Data Science, Business Intelligence, Creative Services, and all 8 ecosystem platforms across Google, Bing, ChatGPT, Perplexity, Gemini, and Claude.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(
            [
              ['/llms.txt', 'llms.txt'],
              ['/llms-full.txt', 'llms-full.txt'],
              ['/robots.txt', 'robots.txt'],
              ['/sitemap.xml', 'sitemap.xml'],
            ] as const
          ).map(([href, label]) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-white border border-[#E4E8F0] hover:border-[#BFDBFE] rounded-lg whitespace-nowrap"
            >
              <span>{label}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ))}
        </div>
      </div>

      {/* Live Technical SEO & AEO Readiness Strip */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Search &amp; AI Visibility Foundation (Active)
              </h2>
              <p className="text-xs text-[#64748B]">
                All 6 core technical SEO &amp; Answer Engine Optimization signals are live on this app.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              void handleCopy(
                'head-bundle',
                buildPortableSeoHeadSnippet(brandName, websiteUrl, RUFFNECK_BRAND.founderName),
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg cursor-pointer whitespace-nowrap"
          >
            {copiedKey === 'head-bundle' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedKey === 'head-bundle'
                ? 'Copied Head Tags'
                : 'Copy Head Tags for Main Site'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SEO_READINESS_CHECKS.map((item) => (
            <div
              key={item.label}
              className="flex items-start gap-2 p-3 rounded-xl bg-[#F8FAFC] border border-[#E4E8F0]"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F172A] truncate">{item.label}</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Mode Switcher + Flagship Quick Picks */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#E6EBF3] rounded-xl w-fit">
          {(
            [
              ['ads', 'Paid Ads', Megaphone],
              ['seo', 'SEO Engine', Search],
              ['aeo', 'AEO (AI Answers)', Sparkles],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                setError(null);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap transition-all ${
                mode === id
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#64748B] mr-1">Flagship:</span>
          {flagshipServices.map((svc) => (
            <button
              key={svc.id}
              type="button"
              onClick={() => {
                setServiceFocus(svc.name);
                setObjective(svc.adObjective);
                setNotice(`Loaded flagship focus "${svc.name}" — click Generate to build your pack.`);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-all whitespace-nowrap ${
                serviceFocus === svc.name
                  ? 'bg-[#0B1220] border-[#0B1220] text-white'
                  : 'bg-white border-[#E4E8F0] text-[#334155] hover:border-[#BFDBFE]'
              }`}
            >
              {svc.name}
            </button>
          ))}
        </div>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="surface-card p-5 space-y-4"
      >
        <SmartSuggestBar
          studio="growth"
          brandName={brandName}
          activeServiceName={serviceFocus}
          defaultKeyword={serviceFocus}
          title="Pick a RuffNeck service or generate ad/SEO campaign angles"
          onPickService={(svc) => {
            setServiceFocus(svc.name);
            setObjective(svc.adObjective);
          }}
          onPickSuggestion={(sug) => {
            setServiceFocus(sug.value);
            if (sug.secondary) setObjective(sug.secondary);
            if (sug.audience) setTargetMarket(sug.audience);
          }}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Service / offer</span>
            <input
              type="text"
              required
              list="growth-services"
              value={serviceFocus}
              onChange={(e) => setServiceFocus(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
            <datalist id="growth-services">
              {RUFFNECK_BRAND.services.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Target market</span>
            <input
              type="text"
              value={targetMarket}
              onChange={(e) => setTargetMarket(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>
          {mode === 'ads' ? (
            <>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Ad network</span>
                <select
                  value={adPlatform}
                  onChange={(e) =>
                    setAdPlatform(e.target.value as 'google' | 'meta' | 'linkedin' | 'tiktok')
                  }
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
                >
                  <option value="meta">Meta (Facebook &amp; IG)</option>
                  <option value="google">Google Search Ads</option>
                  <option value="linkedin">LinkedIn Ads</option>
                  <option value="tiktok">TikTok / Video Ads</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Weekly budget</span>
                <input
                  type="text"
                  value={budgetLabel}
                  onChange={(e) => setBudgetLabel(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
            </>
          ) : (
            <label className="block md:col-span-2">
              <span className="text-xs font-medium text-[#475569]">Brand website</span>
              <input
                type="text"
                readOnly
                value={websiteUrl}
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-[#F8FAFC] text-[#475569] font-mono"
              />
            </label>
          )}
        </div>

        <div className="pt-3 border-t border-[#E4E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {mode === 'ads' ? (
            <input
              type="text"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Conversion goal (e.g., WhatsApp inquiries)"
              className="flex-1 max-w-md px-3 py-2 text-xs border border-[#E4E8F0] rounded-md"
            />
          ) : (
            <p className="text-xs text-[#64748B]">
              {mode === 'seo'
                ? 'Grounded with live Google Search demand to build keywords, meta tags, and article copy.'
                : 'Generates citation-ready answers, Schema.org JSON-LD, and llms.txt for AI search engines.'}
            </p>
          )}
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl btn-primary-modern disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating {mode.toUpperCase()}...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>
                  Generate{' '}
                  {mode === 'ads' ? 'Ad Campaign' : mode === 'seo' ? 'SEO Pack' : 'AEO Kit'}
                </span>
              </>
            )}
          </button>
        </div>
      </form>

      {notice && (
        <div className="px-4 py-3 text-sm text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md">
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Results Split View */}
      {filteredAssets.length === 0 ? (
        <div className="surface-card px-6 py-14 text-center">
          <p className="text-sm font-semibold text-[#0F172A]">
            No saved {mode.toUpperCase()} assets yet
          </p>
          <p className="mt-1 text-sm text-[#475569]">
            Enter a service above and generate your first {brandName} {mode.toUpperCase()} pack.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* History List */}
          <aside className="xl:col-span-4 surface-card divide-y divide-[#EEF2F7] max-h-[700px] overflow-y-auto">
            {filteredAssets.map((item) => {
              const active = activeAsset?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    active ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span className="font-semibold text-[#1D4ED8]">{capitalize(item.channel)}</span>
                    <span className="font-mono tabular-nums">{formatShortDate(item.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#0F172A] truncate">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#475569] truncate">{item.targetMarket}</p>
                </button>
              );
            })}
          </aside>

          {/* Detail Panel */}
          {activeAsset && parsedPayload && (
            <section className="xl:col-span-8 surface-card p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E4E8F0]">
                <div>
                  <h2 className="text-lg font-semibold text-[#0F172A]">{activeAsset.title}</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {activeAsset.serviceFocus} · {activeAsset.targetMarket}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {mode === 'ads' && adsData && (
                    <button
                      type="button"
                      onClick={() => handleSendAdToSocial(adsData)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-primary-modern font-semibold rounded-lg cursor-pointer"
                    >
                      <span>Send to Social Studio</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteAsset(activeAsset.id);
                      setSelectedId(null);
                    }}
                    className="p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                    aria-label="Delete asset"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Paid Ads View */}
              {adsData && (
                <div className="space-y-5 text-sm">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider">
                        Ad Headlines
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleCopy('hl', (adsData.headlines || []).join('\n'))}
                        className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] cursor-pointer"
                      >
                        {copiedKey === 'hl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>Copy</span>
                      </button>
                    </div>
                    <ul className="space-y-1.5">
                      {(adsData.headlines || []).map((h, i) => (
                        <li key={i} className="px-3 py-2 bg-[#F8FAFC] border border-[#E4E8F0] rounded font-medium text-[#0F172A]">
                          {h}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider">
                        Primary Ad Copy
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleCopy('pt', adsData.primaryText || '')}
                        className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] cursor-pointer"
                      >
                        {copiedKey === 'pt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>Copy</span>
                      </button>
                    </div>
                    <p className="p-3.5 bg-[#F8FAFC] border border-[#E4E8F0] rounded whitespace-pre-wrap text-[#0F172A] leading-relaxed">
                      {adsData.primaryText}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider mb-2">
                        Descriptions &amp; CTA
                      </h3>
                      <div className="space-y-2 text-xs text-[#475569]">
                        {(adsData.descriptions || []).map((d, i) => (
                          <p key={i} className="p-2.5 bg-[#F8FAFC] border border-[#E4E8F0] rounded">{d}</p>
                        ))}
                        <p className="font-medium text-[#0F172A]">CTA Button: {adsData.ctaButton}</p>
                      </div>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider mb-2">
                        Audience Targeting
                      </h3>
                      <ul className="space-y-1 text-xs text-[#475569] list-disc pl-4">
                        {(adsData.audienceTargeting || []).map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider mb-2">
                      Video / Reel Hook Script
                    </h3>
                    <p className="p-3.5 bg-[#F8FAFC] border border-[#E4E8F0] rounded text-xs whitespace-pre-wrap leading-relaxed text-[#0F172A]">
                      {adsData.videoScript}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <h3 className="font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
                        Target Keywords
                      </h3>
                      <p className="p-2.5 bg-[#F8FAFC] border border-[#E4E8F0] rounded font-mono leading-relaxed">
                        {(adsData.keywords || []).join(', ')}
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
                        Negative Keywords
                      </h3>
                      <p className="p-2.5 bg-[#F8FAFC] border border-[#E4E8F0] rounded font-mono leading-relaxed">
                        {(adsData.negativeKeywords || []).join(', ')}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-[#475569] pt-2 border-t border-[#E4E8F0]">
                    <strong className="text-[#0F172A]">Budget split:</strong> {adsData.budgetAdvice}
                  </p>
                </div>
              )}

              {/* SEO Pack View */}
              {seoData && (
                <div className="space-y-5 text-sm">
                  <div className="p-4 bg-[#F8FAFC] border border-[#E4E8F0] rounded space-y-1">
                    <p className="text-xs font-mono text-[#64748B]">/{seoData.slug}</p>
                    <p className="text-base font-semibold text-[#1D4ED8]">{seoData.metaTitle}</p>
                    <p className="text-xs text-[#475569]">{seoData.metaDescription}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div>
                      <h3 className="font-semibold text-[#0F172A] mb-1.5">Primary keywords</h3>
                      <ul className="space-y-1 text-[#475569] font-mono">
                        {(seoData.keywords?.primary || []).map((k, i) => <li key={i}>{k}</li>)}
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#0F172A] mb-1.5">Local (Kano / NG)</h3>
                      <ul className="space-y-1 text-[#475569] font-mono">
                        {(seoData.keywords?.local || []).map((k, i) => <li key={i}>{k}</li>)}
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#0F172A] mb-1.5">Long-tail queries</h3>
                      <ul className="space-y-1 text-[#475569] font-mono">
                        {(seoData.keywords?.longTail || []).map((k, i) => <li key={i}>{k}</li>)}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider">
                        HTML Meta &amp; OpenGraph Snippet
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleCopy('meta', seoData.htmlMetaSnippet || '')}
                        className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] cursor-pointer"
                      >
                        {copiedKey === 'meta' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>Copy HTML</span>
                      </button>
                    </div>
                    <pre className="p-3 bg-[#111827] text-[#F8FAFC] text-xs font-mono rounded overflow-x-auto">
                      {seoData.htmlMetaSnippet}
                    </pre>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider">
                        SEO Landing Page / Article Copy
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            `${seoData.slug || 'seo-article'}.md`,
                            seoData.articleMarkdown || '',
                            'text/markdown;charset=utf-8',
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download .md</span>
                      </button>
                    </div>
                    <div className="p-4 bg-[#F8FAFC] border border-[#E4E8F0] rounded text-xs whitespace-pre-wrap leading-relaxed max-h-[360px] overflow-y-auto text-[#0F172A]">
                      {seoData.articleMarkdown}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
                      On-Page Checklist
                    </h3>
                    <ul className="space-y-1 text-xs text-[#475569] list-disc pl-4">
                      {(seoData.onPageChecklist || []).map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </div>
                </div>
              )}

              {/* AEO Kit View */}
              {aeoData && (
                <div className="space-y-5 text-sm">
                  <div>
                    <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider mb-2">
                      Questions buyers ask AI engines
                    </h3>
                    <ul className="space-y-1.5 text-xs text-[#0F172A] list-disc pl-4">
                      {(aeoData.targetPrompts || []).map((q, i) => <li key={i}>{q}</li>)}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider mb-2">
                      Citation-ready Direct Answers (40–60 words)
                    </h3>
                    <div className="space-y-3">
                      {(aeoData.directAnswers || []).map((item, i) => (
                        <div key={i} className="p-3.5 bg-[#F8FAFC] border border-[#E4E8F0] rounded space-y-1">
                          <p className="text-xs font-semibold text-[#0F172A]">{item.question}</p>
                          <p className="text-xs text-[#475569] leading-relaxed">{item.answer}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider">
                        Schema.org JSON-LD (Paste in website &lt;head&gt;)
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleCopy('schema', aeoData.faqSchemaJsonLd || '')}
                        className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] cursor-pointer"
                      >
                        {copiedKey === 'schema' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>Copy JSON-LD</span>
                      </button>
                    </div>
                    <pre className="p-3 bg-[#111827] text-[#F8FAFC] text-[11px] font-mono rounded overflow-x-auto max-h-[260px]">
                      {aeoData.faqSchemaJsonLd}
                    </pre>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider">
                        /llms.txt (AI Crawler Summary)
                      </h3>
                      <button
                        type="button"
                        onClick={() => downloadTextFile('llms.txt', aeoData.llmsTxt || '')}
                        className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download llms.txt</span>
                      </button>
                    </div>
                    <pre className="p-3 bg-[#F8FAFC] border border-[#E4E8F0] text-xs font-mono rounded overflow-x-auto whitespace-pre-wrap">
                      {aeoData.llmsTxt}
                    </pre>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
                      AI Authority &amp; Entity Checklist
                    </h3>
                    <ul className="space-y-1 text-xs text-[#475569] list-disc pl-4">
                      {(aeoData.entityChecklist || []).map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
