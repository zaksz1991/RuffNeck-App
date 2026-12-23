import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  Copy,
  FileSpreadsheet,
  Gamepad2,
  GraduationCap,
  Maximize2,
  Megaphone,
  Minimize2,
  Monitor,
  Plus,
  RotateCw,
  Search,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import {
  RUFFNECK_BRAND,
  RUFFNECK_ECOSYSTEM_PLATFORMS,
  type RuffNeckServiceItem,
} from '../brand';
import type { Campaign, Lead, LeadStatus, PlatformItem, WorkspaceTab } from '../types';
import { NativePlatformApp } from './NativePlatformApps';

interface PlatformWorkspaceViewProps {
  activePlatformId: string | null;
  onSelectPlatform: (platformId: string) => void;
  onLaunchStudio: (item: RuffNeckServiceItem, targetTab: WorkspaceTab) => void;
  onQuickSaveLead: (
    data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  leads: Lead[];
  campaigns: Campaign[];
  platformItems: PlatformItem[];
  onCreatePlatformItem: (
    data: Omit<PlatformItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string>;
  onUpdatePlatformItem: (
    id: string,
    patch: Partial<Pick<PlatformItem, 'title' | 'subtitle' | 'category' | 'status' | 'metricValue' | 'dataJson'>>,
  ) => Promise<void>;
  onDeletePlatformItem: (id: string) => Promise<void>;
  onUpdateLeadStatus: (id: string, status: LeadStatus) => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

function getPillarIcon(category: RuffNeckServiceItem['category']) {
  if (category === 'Learning & Development') return GraduationCap;
  if (category === 'Gaming & Simulation') return Gamepad2;
  return Briefcase;
}

function getPillarGradient(category: RuffNeckServiceItem['category']): string {
  if (category === 'Learning & Development') return 'from-[#065F46] to-[#0D9488]';
  if (category === 'Gaming & Simulation') return 'from-[#3730A3] to-[#0284C7]';
  return 'from-[#0B1E3A] to-[#1D4ED8]';
}

export function PlatformWorkspaceView({
  activePlatformId,
  onSelectPlatform,
  onLaunchStudio,
  onQuickSaveLead,
  leads,
  campaigns,
  platformItems,
  onCreatePlatformItem,
  onUpdatePlatformItem,
  onDeletePlatformItem,
  onUpdateLeadStatus,
  onNavigateTab,
}: PlatformWorkspaceViewProps) {
  const activePlatform =
    RUFFNECK_ECOSYSTEM_PLATFORMS.find((p) => p.id === activePlatformId) ||
    RUFFNECK_ECOSYSTEM_PLATFORMS[0];

  const [viewMode, setViewMode] = useState<'native' | 'live'>('native');
  const [viewDevice, setViewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [expanded, setExpanded] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Quick early-adopter / partner lead logger inside the active platform workspace
  const [leadName, setLeadName] = useState('');
  const [leadContact, setLeadContact] = useState('');
  const [leadRole, setLeadRole] = useState('Early Adopter');
  const [leadNote, setLeadNote] = useState('');
  const [savingLead, setSavingLead] = useState(false);
  const [leadSavedMsg, setLeadSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setLeadSavedMsg(null);
    setIframeKey((k) => k + 1);
  }, [activePlatform.id]);

  const relatedLeads = leads.filter(
    (l) =>
      l.industry.toLowerCase() === activePlatform.name.toLowerCase() ||
      l.company.toLowerCase().includes(activePlatform.name.toLowerCase()),
  );

  const handleCopyUrl = async () => {
    if (!activePlatform.liveUrl) return;
    await navigator.clipboard.writeText(activePlatform.liveUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleLogLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim()) return;
    setSavingLead(true);
    setLeadSavedMsg(null);
    try {
      const parts = leadName.trim().split(/\s+/);
      const isEmail = leadContact.includes('@');
      await onQuickSaveLead({
        campaignId: '',
        firstName: parts[0] || leadName.trim(),
        lastName: parts.slice(1).join(' '),
        fullName: leadName.trim(),
        email: isEmail ? leadContact.trim() : '',
        company: `${activePlatform.name} (${leadRole})`,
        website: activePlatform.liveUrl || RUFFNECK_BRAND.websiteUrl,
        role: leadRole,
        industry: activePlatform.name,
        location: 'Nigeria / Remote',
        companySize: '',
        linkedinUrl: '',
        triggerNote: leadNote.trim() || `Interested in ${activePlatform.name}`,
        researchSummary: `${leadRole} captured from ${activePlatform.name} live workspace. Contact: ${leadContact.trim() || 'Not provided'}`,
        sourceUrl: activePlatform.liveUrl || '',
        status: 'qualified',
      });
      setLeadName('');
      setLeadContact('');
      setLeadNote('');
      setLeadSavedMsg(`Saved to your Leads pipeline under ${activePlatform.name}.`);
    } finally {
      setSavingLead(false);
    }
  };

  const ActiveIcon = getPillarIcon(activePlatform.category);

  return (
    <div className="space-y-6 animate-view-in">
      {/* Header + 8-Platform Quick Dock */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#1D4ED8] font-medium">
              Live Ecosystem Workspace · {RUFFNECK_ECOSYSTEM_PLATFORMS.length} Connected Platforms
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A]">
              RuffNeck Ecosystem Apps
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Launch, preview, test, promote, and capture early-adopter leads for every platform right inside one command center.
            </p>
          </div>
          <a
            href={RUFFNECK_BRAND.websiteUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#BFDBFE] rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all whitespace-nowrap w-fit"
          >
            <span>ruffneck-entertainment.vercel.app</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#1D4ED8]" />
          </a>
        </div>

        {/* 8-Platform Interactive Dock */}
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
          {RUFFNECK_ECOSYSTEM_PLATFORMS.map((plat) => {
            const Icon = getPillarIcon(plat.category);
            const isActive = plat.id === activePlatform.id;
            return (
              <button
                key={plat.id}
                type="button"
                onClick={() => onSelectPlatform(plat.id)}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer group ${
                  isActive
                    ? 'bg-gradient-to-br from-[#0B1220] to-[#1E3A8A] border-[#1D4ED8] text-white shadow-[0_8px_20px_-8px_rgba(29,78,216,0.55)]'
                    : 'bg-white border-[#E4E8F0] hover:border-[#BFDBFE] text-[#0F172A] hover:shadow-[0_6px_16px_-8px_rgba(15,23,42,0.12)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                      isActive ? 'bg-white/15 text-[#38BDF8]' : 'bg-[#EFF6FF] text-[#1D4ED8]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
                  </div>
                </div>
                <p
                  className={`mt-2.5 text-xs font-semibold truncate ${
                    isActive ? 'text-white' : 'text-[#0F172A]'
                  }`}
                >
                  {plat.name.replace('RuffNeck ', '')}
                </p>
                <p
                  className={`mt-0.5 text-[10px] truncate ${
                    isActive ? 'text-blue-200/90' : 'text-[#64748B]'
                  }`}
                >
                  {plat.category === 'Business & Commerce'
                    ? 'Commerce'
                    : plat.category === 'Learning & Development'
                      ? 'EdTech'
                      : '3D Game'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Platform Spotlight Banner + Studio Launch Buttons */}
      <section
        className={`rounded-2xl bg-gradient-to-br ${getPillarGradient(activePlatform.category)} p-6 text-white shadow-[0_14px_36px_-14px_rgba(15,23,42,0.35)]`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 max-w-[68ch]">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center shrink-0">
              <ActiveIcon className="w-6 h-6 text-[#38BDF8]" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-cyan-200/90">
                {activePlatform.category}
              </p>
              <h2 className="mt-0.5 text-2xl font-semibold tracking-tight text-white">
                {activePlatform.name}
              </h2>
              <p className="mt-1.5 text-sm text-white/85 leading-relaxed">
                {activePlatform.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activePlatform.liveUrl && (
              <a
                href={activePlatform.liveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#0B1220] bg-white hover:bg-blue-50 rounded-xl shadow-sm transition-all whitespace-nowrap"
              >
                <span>Open Full App</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/20 rounded-xl transition-all cursor-pointer whitespace-nowrap"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? 'Link copied' : 'Copy link'}</span>
            </button>
          </div>
        </div>

        {/* One-Click Studio Automation Bar */}
        <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-white/75 mr-1">
            Run automation for {activePlatform.name}:
          </span>
          <button
            type="button"
            onClick={() => onLaunchStudio(activePlatform, 'social')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-lg cursor-pointer transition-colors"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Post + Flyer + Promo Video</span>
          </button>
          <button
            type="button"
            onClick={() => onLaunchStudio(activePlatform, 'prospector')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-lg cursor-pointer transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Find Users &amp; Partners</span>
          </button>
          <button
            type="button"
            onClick={() => onLaunchStudio(activePlatform, 'growth')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-lg cursor-pointer transition-colors"
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Ads, SEO &amp; AEO</span>
          </button>
          <button
            type="button"
            onClick={() => onLaunchStudio(activePlatform, 'office')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-lg cursor-pointer transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Pitch Deck &amp; Brief</span>
          </button>
          <button
            type="button"
            onClick={() => onLaunchStudio(activePlatform, 'ebooks')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-lg cursor-pointer transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Write eBook</span>
          </button>
        </div>
      </section>

      {/* Mode Switcher: Built-in Native App vs Live External Preview */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-[#E4E8F0] shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <button
            type="button"
            onClick={() => setViewMode('native')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-all ${
              viewMode === 'native'
                ? 'bg-[#0B1220] text-[#FACC15]'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Built-in App (Works Offline/In-App)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('live')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-all ${
              viewMode === 'live'
                ? 'bg-[#0B1220] text-[#38BDF8]'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Live Site Preview ({activePlatform.name})
          </button>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('intel')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] hover:bg-blue-100 cursor-pointer"
        >
          <span>Open Market Needs Radar</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* NATIVE BUILT-IN PLATFORM APP */}
      {viewMode === 'native' && (
        <NativePlatformApp
          platformId={activePlatform.id}
          items={platformItems}
          leads={leads}
          campaigns={campaigns}
          onCreateItem={onCreatePlatformItem}
          onUpdateItem={onUpdatePlatformItem}
          onDeleteItem={onDeletePlatformItem}
          onUpdateLeadStatus={onUpdateLeadStatus}
          onNavigateTab={onNavigateTab}
        />
      )}

      {/* Main Split: Live Embedded Platform Browser + Early Adopter / Partner Lead Logger */}
      {viewMode === 'live' && (
      <div className={`grid grid-cols-1 ${expanded ? '' : 'xl:grid-cols-12'} gap-6 items-start`}>
        {/* Embedded Live Browser Frame */}
        <section
          className={`${expanded ? 'w-full' : 'xl:col-span-8'} surface-card overflow-hidden flex flex-col`}
        >
          {/* Browser Chrome Toolbar */}
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E4E8F0] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E2E8F0]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#E2E8F0]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#E2E8F0]" />
              </div>
              <div className="flex-1 min-w-0 px-3 py-1 bg-white border border-[#E4E8F0] rounded-lg text-xs font-mono text-[#475569] truncate">
                {activePlatform.liveUrl}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIframeKey((k) => k + 1)}
                title="Reload live app"
                aria-label="Reload live app"
                className="p-1.5 text-[#475569] hover:text-[#0F172A] hover:bg-[#EEF2F7] rounded-lg cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewDevice('desktop')}
                title="Desktop preview"
                aria-label="Desktop preview"
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewDevice === 'desktop'
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#475569] hover:bg-[#EEF2F7]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewDevice('mobile')}
                title="Mobile preview"
                aria-label="Mobile preview"
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewDevice === 'mobile'
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#475569] hover:bg-[#EEF2F7]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                title={expanded ? 'Exit wide preview' : 'Wide preview'}
                aria-label={expanded ? 'Exit wide preview' : 'Wide preview'}
                className="p-1.5 text-[#475569] hover:text-[#0F172A] hover:bg-[#EEF2F7] rounded-lg cursor-pointer"
              >
                {expanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Live Platform Viewport */}
          <div className="bg-[#EEF2F7] flex justify-center p-2 sm:p-3">
            {activePlatform.liveUrl && activePlatform.liveUrl.startsWith('https://') && (
              <iframe
                key={`${activePlatform.id}-${iframeKey}`}
                src={activePlatform.liveUrl}
                title={`${activePlatform.name} live platform`}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                className={`bg-white border border-[#E4E8F0] rounded-xl shadow-sm transition-all duration-200 ${
                  viewDevice === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
                } ${expanded ? 'h-[760px]' : 'h-[580px]'}`}
              />
            )}
          </div>

          <div className="px-4 py-2.5 bg-white border-t border-[#E4E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>
              Interactive live preview of <strong className="text-[#0F172A]">{activePlatform.name}</strong>.
              If a browser blocks framing or sign-in inside the preview, launch the full tab.
            </span>
            {activePlatform.liveUrl && (
              <a
                href={activePlatform.liveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
              >
                <span>Open in new tab</span>
                <ArrowUpRight className="w-3 h-3" />
              </a>
            )}
          </div>
        </section>

        {/* Side Rail: Capabilities + Quick Lead / Partner / Feedback Logger */}
        {!expanded && (
          <aside className="xl:col-span-4 space-y-5">
            {/* Key Capabilities */}
            <div className="surface-card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#0F172A]">Platform capabilities</h3>
              <ul className="space-y-2">
                {activePlatform.deliverables.map((item) => (
                  <li key={item} className="text-xs text-[#475569] flex items-start gap-2.5">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#1D4ED8] shrink-0" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-3 border-t border-[#E4E8F0] text-xs space-y-1">
                <p className="font-medium text-[#0F172A]">Ideal audience</p>
                <p className="text-[#64748b] leading-relaxed">{activePlatform.idealAudience}</p>
              </div>
            </div>

            {/* Quick Early Adopter / Partner Lead Logger */}
            <form onSubmit={handleLogLead} className="surface-card p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    Log adopter, partner or feedback
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Saves straight to your Leads pipeline
                  </p>
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Name *</span>
                <input
                  type="text"
                  required
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="e.g. Musa Ibrahim"
                  className="mt-1 w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Email or WhatsApp</span>
                  <input
                    type="text"
                    value={leadContact}
                    onChange={(e) => setLeadContact(e.target.value)}
                    placeholder="email or phone"
                    className="mt-1 w-full px-2.5 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Type</span>
                  <select
                    value={leadRole}
                    onChange={(e) => setLeadRole(e.target.value)}
                    className="mt-1 w-full px-2 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
                  >
                    <option>Early Adopter</option>
                    <option>Mentor / Advisor</option>
                    <option>Strategic Partner</option>
                    <option>Investor</option>
                    <option>Customer Feedback</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Notes / feedback</span>
                <textarea
                  rows={2}
                  value={leadNote}
                  onChange={(e) => setLeadNote(e.target.value)}
                  placeholder={`Feedback or opportunity for ${activePlatform.name}...`}
                  className="mt-1 w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
                />
              </label>

              <button
                type="submit"
                disabled={savingLead}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg btn-primary-modern cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{savingLead ? 'Saving...' : `Save to ${activePlatform.name} pipeline`}</span>
              </button>

              {leadSavedMsg && (
                <p className="text-xs text-[#15803D] font-medium">{leadSavedMsg}</p>
              )}

              {relatedLeads.length > 0 && (
                <div className="pt-3 border-t border-[#E4E8F0] space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#0F172A] tabular-nums">
                    Saved for {activePlatform.name} ({relatedLeads.length})
                  </p>
                  {relatedLeads.slice(0, 3).map((l) => (
                    <div
                      key={l.id}
                      className="text-[11px] flex items-center justify-between gap-2 text-[#475569]"
                    >
                      <span className="truncate font-medium text-[#0F172A]">{l.fullName}</span>
                      <span className="text-[#64748B] shrink-0">{l.role || 'Lead'}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </aside>
        )}
      </div>
      )}
    </div>
  );
}
