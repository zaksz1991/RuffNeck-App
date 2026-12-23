import { apiFetch } from '../apiClient';
import { useEffect, useState } from 'react';
import {
  Search,
  ExternalLink,
  Plus,
  Check,
  Mail,
  Loader2,
  AlertCircle,
  Copy,
  MessageSquare,
  Building2,
} from 'lucide-react';
import { RUFFNECK_BRAND, type RuffNeckServiceItem } from '../brand';
import type {
  BuyerSignal,
  Campaign,
  DiscoveredProspect,
  GroundedSource,
  UserProfile,
} from '../types';
import { makeId } from '../utils';
import { SmartSuggestBar } from './SmartSuggestBar';

interface ProspectorViewProps {
  campaigns: Campaign[];
  profile: UserProfile | null;
  initialService?: { service: RuffNeckServiceItem; nonce: number } | null;
  onSaveProspects: (
    prospects: DiscoveredProspect[],
    campaignId: string,
  ) => Promise<void>;
  onSaveBuyerSignalAsLead: (
    signal: BuyerSignal,
    keyword: string,
    campaignId: string,
  ) => Promise<void>;
  onComposeForProspect: (prospect: DiscoveredProspect, campaignId: string) => void;
}

const BANNER_IMG = '/src/assets/images/prospector_header_texture_1797992940725.jpg';
const ALL_PLATFORMS = ['Reddit', 'LinkedIn', 'X', 'Facebook', 'Forums', 'YouTube Comments'];

export function ProspectorView({
  campaigns,
  profile,
  initialService,
  onSaveProspects,
  onSaveBuyerSignalAsLead,
  onComposeForProspect,
}: ProspectorViewProps) {
  const [mode, setMode] = useState<'buyers' | 'accounts'>('buyers');
  const [bannerFailed, setBannerFailed] = useState(false);

  // Mode 1: Buyer-Intent Keyword Search state
  const [keyword, setKeyword] = useState('CV');
  const [buyerLocation, setBuyerLocation] = useState('Nigeria');
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([
    'Reddit',
    'LinkedIn',
    'X',
    'Facebook',
    'Forums',
  ]);
  const [buyerCampaignId, setBuyerCampaignId] = useState(campaigns[0]?.id || '');
  const [findingBuyers, setFindingBuyers] = useState(false);
  const [buyerError, setBuyerError] = useState<string | null>(null);
  const [signals, setSignals] = useState<BuyerSignal[]>([]);
  const [buyerSources, setBuyerSources] = useState<GroundedSource[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Mode 2: B2B Account Discovery state
  const [industry, setIndustry] = useState('B2B SaaS');
  const [location, setLocation] = useState('Nigeria');
  const [targetRole, setTargetRole] = useState('Founder / Operations Manager');
  const [companySize, setCompanySize] = useState('11-50 employees');
  const [keywords, setKeywords] = useState('hiring, growing online sales, needs automation');
  const [count, setCount] = useState(5);
  const [selectedCampaignId, setSelectedCampaignId] = useState(campaigns[0]?.id || '');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prospects, setProspects] = useState<DiscoveredProspect[]>([]);
  const [sources, setSources] = useState<GroundedSource[]>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!initialService) return;
    setMode('buyers');
    setKeyword(initialService.service.buyerKeyword);
  }, [initialService?.nonce]);

  const togglePlatform = (plat: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(plat) ? prev.filter((p) => p !== plat) : [...prev, plat],
    );
  };

  const handleFindBuyers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim()) return;
    setFindingBuyers(true);
    setBuyerError(null);
    try {
      const res = await apiFetch('/api/ai/find-buyers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyword: keyword.trim(),
          location: buyerLocation.trim(),
          platforms: selectedPlatforms.length > 0 ? selectedPlatforms : ALL_PLATFORMS,
          brandName: profile?.companyName || RUFFNECK_BRAND.brandName,
          offerPitch: profile?.valuePitch || RUFFNECK_BRAND.defaultPitch,
          ctaContact: `${profile?.whatsappNumber || RUFFNECK_BRAND.whatsappDisplay} · ${profile?.websiteUrl || RUFFNECK_BRAND.websiteDisplay}`,
          count: 6,
        }),
      });
      const data = (await res.json()) as {
        signals?: Array<Omit<BuyerSignal, 'id' | 'saved'>>;
        sources?: GroundedSource[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Buyer search failed.');
      const next: BuyerSignal[] = (data.signals || []).map((s) => ({
        ...s,
        id: makeId(),
        saved: false,
      }));
      setSignals(next);
      setBuyerSources(data.sources || []);
      if (next.length === 0) {
        setBuyerError(
          'No public threads matched that exact query. Try a broader term or use the direct platform search launchers below.',
        );
      }
    } catch (err) {
      setBuyerError(err instanceof Error ? err.message : 'Unable to search for buyers.');
    } finally {
      setFindingBuyers(false);
    }
  };

  const handleCopyReply = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSaveSignal = async (signal: BuyerSignal) => {
    setSaving(true);
    try {
      await onSaveBuyerSignalAsLead(signal, keyword.trim(), buyerCampaignId);
      setSignals((prev) =>
        prev.map((s) => (s.id === signal.id ? { ...s, saved: true } : s)),
      );
    } catch (err) {
      setBuyerError(err instanceof Error ? err.message : 'Failed to save lead.');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!industry.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/ai/prospect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          industry: industry.trim(),
          location: location.trim(),
          targetRole: targetRole.trim(),
          companySize: companySize.trim(),
          keywords: keywords.trim(),
          count,
        }),
      });
      const data = (await res.json()) as {
        prospects?: Array<Omit<DiscoveredProspect, 'id' | 'saved'>>;
        sources?: GroundedSource[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Lead discovery failed.');
      const nextList: DiscoveredProspect[] = (data.prospects || []).map((p) => ({
        ...p,
        id: makeId(),
        saved: false,
      }));
      setProspects(nextList);
      setSources(data.sources || []);
      setSelectedIds(Object.fromEntries(nextList.map((p) => [p.id, true])));
      if (nextList.length === 0) {
        setError('No companies matched those filters. Try broadening your keywords or region.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run prospecting search.');
    } finally {
      setLoading(false);
    }
  };

  const updateProspectField = (
    id: string,
    field: 'contactName' | 'contactRole' | 'contactEmail',
    value: string,
  ) => {
    setProspects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)),
    );
  };

  const handleSaveSingle = async (p: DiscoveredProspect) => {
    setSaving(true);
    setError(null);
    try {
      await onSaveProspects([p], selectedCampaignId);
      setProspects((prev) =>
        prev.map((item) => (item.id === p.id ? { ...item, saved: true } : item)),
      );
      setSelectedIds((prev) => ({ ...prev, [p.id]: false }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save lead.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSelected = async () => {
    const chosen = prospects.filter((p) => selectedIds[p.id] && !p.saved);
    if (chosen.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveProspects(chosen, selectedCampaignId);
      const savedSet = new Set(chosen.map((c) => c.id));
      setProspects((prev) =>
        prev.map((item) => (savedSet.has(item.id) ? { ...item, saved: true } : item)),
      );
      setSelectedIds({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save selected leads.');
    } finally {
      setSaving(false);
    }
  };

  const selectedCount = prospects.filter((p) => selectedIds[p.id] && !p.saved).length;

  // Direct high-intent search URLs for real-time manual social listening
  const kw = keyword.trim() || 'CV';
  const loc = buyerLocation.trim();
  const quickLaunchers = [
    {
      label: 'Google buyer intent',
      url: `https://www.google.com/search?q=${encodeURIComponent(`("need a ${kw}" OR "looking for ${kw}" OR "recommend ${kw}" OR "help with my ${kw}") ${loc}`)}`,
    },
    {
      label: 'Reddit threads',
      url: `https://www.google.com/search?q=${encodeURIComponent(`site:reddit.com "${kw}" ("need" OR "help" OR "recommend" OR "review") ${loc}`)}`,
    },
    {
      label: 'X / Twitter posts',
      url: `https://x.com/search?q=${encodeURIComponent(`"${kw}" ("need a" OR "looking for" OR "who does" OR "recommend") ${loc}`)}&f=live`,
    },
    {
      label: 'LinkedIn posts',
      url: `https://www.google.com/search?q=${encodeURIComponent(`site:linkedin.com/posts "${kw}" ("looking for" OR "need" OR "recommend") ${loc}`)}`,
    },
    {
      label: 'Facebook posts',
      url: `https://www.google.com/search?q=${encodeURIComponent(`site:facebook.com "${kw}" ("need" OR "looking for" OR "who can") ${loc}`)}`,
    },
    {
      label: 'Nairaland & forums',
      url: `https://www.google.com/search?q=${encodeURIComponent(`(site:nairaland.com OR site:quora.com) "${kw}" ("need" OR "help" OR "recommend") ${loc}`)}`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-lg border border-[#E4E8F0] bg-[#111827] min-h-[140px] flex items-end">
        {!bannerFailed && (
          <img
            src={BANNER_IMG}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#0B1E3A]/90 via-[#0B1E3A]/70 to-[#0B1E3A]/40"
          aria-hidden="true"
        />
        <div className="relative px-6 py-6 w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-semibold tracking-tight text-white">Customer Finder</h1>
            <p className="mt-1.5 text-sm text-slate-200 leading-relaxed">
              Type any service keyword like &ldquo;CV&rdquo;, &ldquo;Logo&rdquo;, or &ldquo;Website&rdquo; to find real people asking for it across search engines, social platforms, and comment threads.
            </p>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#E9EDF2] rounded-md">
        <button
          type="button"
          onClick={() => setMode('buyers')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'buyers'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Find buyers by keyword</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('accounts')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'accounts'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>B2B account discovery</span>
        </button>
      </div>

      {mode === 'buyers' ? (
        <div className="space-y-6">
          {/* Buyer Intent Form */}
          <form
            onSubmit={handleFindBuyers}
            className="surface-card p-6 space-y-5"
          >
            <SmartSuggestBar
              studio="prospector"
              brandName={profile?.companyName || RUFFNECK_BRAND.brandName}
              defaultKeyword={keyword}
              title="Pick a RuffNeck service or generate high-intent buyer keywords"
              onPickService={(svc) => {
                setKeyword(svc.buyerKeyword);
              }}
              onPickSuggestion={(sug) => {
                setKeyword(sug.value);
                if (sug.secondary) setBuyerLocation(sug.secondary);
              }}
            />
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <label className="block md:col-span-5">
                <span className="text-xs font-medium text-[#475569]">Service or product keyword *</span>
                <input
                  type="text"
                  required
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="e.g. CV, Resume, Website, Logo, Virtual Assistant"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-medium text-[#0F172A] border border-[#E4E8F0] rounded-md focus:border-[#1D4ED8] outline-none"
                />
              </label>
              <label className="block md:col-span-4">
                <span className="text-xs font-medium text-[#475569]">Target market / location</span>
                <input
                  type="text"
                  value={buyerLocation}
                  onChange={(e) => setBuyerLocation(e.target.value)}
                  placeholder="e.g. Nigeria, Kano, Lagos, UK, Global"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm text-[#0F172A] border border-[#E4E8F0] rounded-md focus:border-[#1D4ED8] outline-none"
                />
              </label>
              <div className="md:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={findingBuyers}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  {findingBuyers ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Searching web...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" aria-hidden="true" />
                      <span>Find customers</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Platform selectors */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E4E8F0]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#64748B] mr-1">Platforms:</span>
                {ALL_PLATFORMS.map((plat) => {
                  const active = selectedPlatforms.includes(plat);
                  return (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => togglePlatform(plat)}
                      className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                          : 'bg-white border-[#E4E8F0] text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {plat}
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 text-xs text-[#475569]">
                <span>Save to campaign</span>
                <select
                  value={buyerCampaignId}
                  onChange={(e) => setBuyerCampaignId(e.target.value)}
                  className="px-2.5 py-1.5 text-xs text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md max-w-[190px]"
                >
                  <option value="">Unassigned</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Quick live platform presets */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#475569]">
              <span className="text-[#64748B]">Direct live searches:</span>
              {quickLaunchers.map((item) => (
                <a
                  key={item.label}
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline whitespace-nowrap"
                >
                  <span>{item.label}</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              ))}
            </div>
          </form>

          {buyerError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{buyerError}</span>
            </div>
          )}

          {/* Buyer Signals List */}
          {signals.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm text-[#475569]">
                Found <strong className="font-mono tabular-nums text-[#0F172A]">{signals.length}</strong> live public buyer-intent posts for &ldquo;{keyword}&rdquo;. Each reply is tailored to{' '}
                {profile?.companyName || RUFFNECK_BRAND.brandName}.
              </p>

              {signals.map((s) => (
                <article
                  key={s.id}
                  className="surface-card p-5 space-y-3.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-semibold text-[#1D4ED8]">{s.platform}</span>
                        <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                        <span className="text-[#475569]">{s.authorName}</span>
                        <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                        <span className="text-[#64748B]">{s.location}</span>
                        <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                        <span className="font-medium text-[#15803D]">{s.intentLevel}</span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-[#0F172A]">
                        {s.needSummary}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {s.postUrl && (
                        <a
                          href={s.postUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded-md whitespace-nowrap"
                        >
                          <span>Open post</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                      {s.saved ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#15803D]">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Saved</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSaveSignal(s)}
                          disabled={saving}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs btn-primary-modern font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Save lead</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {s.quoteSnippet && (
                    <p className="text-xs text-[#475569] italic leading-relaxed">
                      &ldquo;{s.quoteSnippet}&rdquo;
                    </p>
                  )}

                  {s.suggestedReply && (
                    <div className="bg-[#F8FAFC] border border-[#E4E8F0] rounded-md p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0F172A]">
                          Suggested public reply / DM
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyReply(s.id, s.suggestedReply)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          {copiedId === s.id ? (
                            <>
                              <Check className="w-3 h-3 text-[#15803D]" />
                              <span className="text-[#15803D]">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy reply</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-sm text-[#0F172A] whitespace-pre-wrap leading-relaxed">
                        {s.suggestedReply}
                      </p>
                    </div>
                  )}
                </article>
              ))}

              {buyerSources.length > 0 && (
                <div className="surface-card p-4">
                  <p className="text-xs font-medium text-[#475569] mb-2">Grounded web sources</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                    {buyerSources.map((s) => (
                      <a
                        key={s.url}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline truncate max-w-[300px]"
                      >
                        <span className="truncate">{s.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {!findingBuyers && signals.length === 0 && (
            <div className="surface-card px-6 py-12 text-center space-y-2">
              <MessageSquare className="w-6 h-6 text-[#94A3B8] mx-auto" strokeWidth={1.5} />
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Search real customer demand by keyword
              </h2>
              <p className="text-sm text-[#475569] max-w-lg mx-auto">
                Click <strong>Find customers</strong> above for &ldquo;{keyword}&rdquo; or try &ldquo;Website design&rdquo;, &ldquo;Logo design&rdquo;, &ldquo;Virtual assistant&rdquo;, or &ldquo;Data analysis&rdquo;. Every result links directly to the public post with a ready-to-send reply.
              </p>
            </div>
          )}
        </div>
      ) : (
        /* Mode 2: Existing B2B Account Discovery */
        <div className="space-y-6">
          <form
            onSubmit={handleDiscover}
            className="surface-card p-6 space-y-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Target industry</span>
                <input
                  type="text"
                  required
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Region or city</span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Buyer role</span>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Company size</span>
                <select
                  value={companySize}
                  onChange={(e) => setCompanySize(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md"
                >
                  <option value="">Any size</option>
                  <option value="1-10 employees">1–10 employees</option>
                  <option value="11-50 employees">11–50 employees</option>
                  <option value="50-250 employees">50–250 employees</option>
                  <option value="250-1000 employees">250–1,000 employees</option>
                  <option value="1000+ employees">1,000+ employees</option>
                </select>
              </label>
              <label className="block lg:col-span-2">
                <span className="text-xs font-medium text-[#475569]">Buying triggers or focus keywords</span>
                <input
                  type="text"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md"
                />
              </label>
            </div>

            <div className="pt-2 border-t border-[#E4E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-[#475569]">
                  <span>Results</span>
                  <select
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    className="px-2.5 py-1.5 text-sm border border-[#E4E8F0] rounded-md font-mono tabular-nums"
                  >
                    <option value={3}>3</option>
                    <option value={5}>5</option>
                    <option value={8}>8</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 text-xs text-[#475569]">
                  <span>Assign to campaign</span>
                  <select
                    value={selectedCampaignId}
                    onChange={(e) => setSelectedCampaignId(e.target.value)}
                    className="px-2.5 py-1.5 text-sm border border-[#E4E8F0] rounded-md max-w-[220px]"
                  >
                    <option value="">No campaign</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Searching live web...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Find companies</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {error && (
            <div className="flex items-start gap-2.5 px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {prospects.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-[#475569]">
                  Found <span className="font-mono tabular-nums font-medium text-[#0F172A]">{prospects.length}</span> accounts.
                </p>
                <button
                  type="button"
                  onClick={handleSaveSelected}
                  disabled={selectedCount === 0 || saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#111827] hover:bg-[#1F2937] disabled:opacity-40 rounded-md cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save selected ({selectedCount})</span>
                </button>
              </div>

              <div className="space-y-3">
                {prospects.map((p) => (
                  <article key={p.id} className="surface-card p-5 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedIds[p.id]) && !p.saved}
                          disabled={p.saved}
                          onChange={(e) =>
                            setSelectedIds((prev) => ({ ...prev, [p.id]: e.target.checked }))
                          }
                          className="mt-1 h-4 w-4 accent-[#1D4ED8] rounded"
                        />
                        <div>
                          <div className="flex flex-wrap items-baseline gap-x-2.5">
                            <h3 className="text-base font-semibold text-[#0F172A]">{p.company}</h3>
                            {p.website && (
                              <a
                                href={p.website.startsWith('http') ? p.website : `https://${p.website}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] hover:underline"
                              >
                                <span>{p.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[#64748B]">
                            {[p.industry, p.location, p.companySize].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onComposeForProspect(p, selectedCampaignId)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Draft email</span>
                        </button>
                        {p.saved ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#15803D]">
                            <Check className="w-3.5 h-3.5" />
                            <span>Saved</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSaveSingle(p)}
                            disabled={saving}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] rounded-md cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Save lead</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {p.researchSummary && (
                      <p className="text-sm text-[#475569] leading-relaxed pl-7">{p.researchSummary}</p>
                    )}
                    <div className="pl-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={p.contactName}
                        onChange={(e) => updateProspectField(p.id, 'contactName', e.target.value)}
                        placeholder="Confirm contact name"
                        className="px-2.5 py-1.5 text-xs border border-[#E4E8F0] rounded bg-[#F8FAFC]"
                      />
                      <input
                        type="text"
                        value={p.contactRole}
                        onChange={(e) => updateProspectField(p.id, 'contactRole', e.target.value)}
                        placeholder="Role / title"
                        className="px-2.5 py-1.5 text-xs border border-[#E4E8F0] rounded bg-[#F8FAFC]"
                      />
                      <input
                        type="email"
                        value={p.contactEmail}
                        onChange={(e) => updateProspectField(p.id, 'contactEmail', e.target.value)}
                        placeholder="Add verified email"
                        className="px-2.5 py-1.5 text-xs border border-[#E4E8F0] rounded bg-[#F8FAFC]"
                      />
                    </div>
                  </article>
                ))}
              </div>

              {sources.length > 0 && (
                <div className="surface-card p-4">
                  <p className="text-xs font-medium text-[#475569] mb-2">Web sources cited</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                    {sources.map((s) => (
                      <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="text-[#1D4ED8] hover:underline truncate max-w-[300px]">
                        {s.title}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
