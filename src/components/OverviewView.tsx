import {
  ArrowRight,
  Plus,
  Search,
  Mail,
  Calendar,
  Film,
  Megaphone,
  FileSpreadsheet,
  BookOpen,
  Globe,
  Smartphone,
  Sparkles,
  Radar,
  Zap,
  FileText,
  Wallet,
} from 'lucide-react';
import {
  RUFFNECK_ASSETS,
  RUFFNECK_BRAND,
  RUFFNECK_SERVICE_CATALOG,
  type RuffNeckServiceItem,
} from '../brand';
import type { Campaign, EmailRecord, Lead, WorkspaceTab } from '../types';
import { capitalize, formatShortDate, statusTextColor } from '../utils';
import { ServicesShowcase } from './ServicesShowcase';

interface OverviewViewProps {
  leads: Lead[];
  campaigns: Campaign[];
  emails: EmailRecord[];
  socialCount?: number;
  ebookCount?: number;
  growthCount?: number;
  onNavigate: (tab: WorkspaceTab) => void;
  onLaunchService: (service: RuffNeckServiceItem, targetTab: WorkspaceTab) => void;
  onOpenPlatform: (platformId: string) => void;
  onOpenEmail: (email: EmailRecord) => void;
  onOpenLead: (lead: Lead) => void;
  onSeedStarterData: () => Promise<void>;
  seeding: boolean;
}

export function OverviewView({
  leads,
  campaigns,
  emails,
  socialCount = 0,
  ebookCount = 0,
  growthCount = 0,
  onNavigate,
  onLaunchService,
  onOpenPlatform,
  onOpenEmail,
  onOpenLead,
  onSeedStarterData,
  seeding,
}: OverviewViewProps) {
  const activeCampaigns = campaigns.filter((c) => c.status === 'active').length;
  const sentEmails = emails.filter(
    (e) => e.status === 'sent' || e.status === 'replied' || e.status === 'bounced',
  ).length;
  const repliedEmails = emails.filter((e) => e.status === 'replied').length;
  const replyRate = sentEmails > 0 ? ((repliedEmails / sentEmails) * 100).toFixed(1) : '0.0';
  const draftCount = emails.filter((e) => e.status === 'draft').length;

  const stageCounts = {
    new: leads.filter((l) => l.status === 'new').length,
    qualified: leads.filter((l) => l.status === 'qualified').length,
    contacted: leads.filter((l) => l.status === 'contacted').length,
    replied: leads.filter((l) => l.status === 'replied').length,
    converted: leads.filter((l) => l.status === 'converted').length,
  };
  const maxStage = Math.max(1, ...Object.values(stageCounts));

  const recentEmails = [...emails]
    .sort((a, b) => (b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0))
    .slice(0, 6);

  const recentLeads = [...leads]
    .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
    .slice(0, 5);

  const isEmpty = leads.length === 0 && campaigns.length === 0 && emails.length === 0;

  return (
    <div className="space-y-8 animate-view-in">
      {/* Executive Command Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1220] via-[#0F2447] to-[#0B4F71] p-6 sm:p-8 text-white shadow-[0_18px_40px_-16px_rgba(11,18,32,0.45)]">
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#00B4D8]/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-[#1D4ED8]/25 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="flex items-start gap-4 max-w-[68ch]">
            <img
              src={RUFFNECK_ASSETS.logo}
              alt="RuffNeck Entertainment official logo"
              className="hidden sm:block w-16 h-16 rounded-2xl object-cover ring-2 ring-[#00B4FF]/45 shadow-[0_10px_28px_-8px_rgba(0,180,255,0.65)] shrink-0"
            />
            <div className="space-y-2">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#38BDF8]">
                {RUFFNECK_BRAND.brandName} · {RUFFNECK_BRAND.registration} · {RUFFNECK_BRAND.location}
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                {RUFFNECK_BRAND.tagline}
              </h1>
              <p className="text-sm text-slate-200/90 leading-relaxed">
                {RUFFNECK_BRAND.motto} Operate Customer Support, IT &amp; Physical Services, Data Science, BI, Creative Services, Airtime &amp; Data Exchange, and 8 live platforms from one workspace.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('intel')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#020B1C] bg-[#38BDF8] hover:bg-[#0EA5E9] rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer"
            >
              <Radar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Needs Radar</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('services')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-[#020B1C] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Services &amp; Flyers</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('telecom')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#0B1220] bg-white hover:bg-blue-50 rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>Airtime &amp; Data</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('essentials')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#020B1C] bg-[#34D399] hover:bg-[#10B981] rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>12 Nigeria Essentials</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('prodocs')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CV, LinkedIn &amp; Plans</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('payouts')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Payouts &amp; Delivery</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ecosystem')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-xl transition-all whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
              <span>Platforms (8)</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('social')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-xl transition-all whitespace-nowrap cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
              <span>Post + Flyer + Video</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('prospector')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] border border-blue-400/30 rounded-xl transition-all whitespace-nowrap cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Find buyers</span>
            </button>
          </div>
        </div>
      </section>

      {/* Modern Elevated 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-5">
          <p className="text-xs font-medium text-[#64748B]">Total leads</p>
          <p className="mt-2 text-3xl font-semibold text-[#0F172A] font-mono tabular-nums tracking-tight">
            {leads.length}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            {stageCounts.qualified} qualified · {stageCounts.new} new
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs font-medium text-[#64748B]">Active campaigns</p>
          <p className="mt-2 text-3xl font-semibold text-[#0F172A] font-mono tabular-nums tracking-tight">
            {activeCampaigns}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            {campaigns.length} total campaigns
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs font-medium text-[#64748B]">Emails sent</p>
          <p className="mt-2 text-3xl font-semibold text-[#0F172A] font-mono tabular-nums tracking-tight">
            {sentEmails}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            {draftCount} drafts in queue
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs font-medium text-[#64748B]">Reply rate</p>
          <p className="mt-2 text-3xl font-semibold text-[#0F172A] font-mono tabular-nums tracking-tight">
            {replyRate}%
          </p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            {repliedEmails} replies logged
          </p>
        </div>
      </div>

      {/* Onboarding banner when workspace is empty */}
      {isEmpty && (
        <div className="surface-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Jumpstart your RuffNeck growth pipeline
            </h2>
            <p className="mt-1 text-sm text-[#475569] max-w-[62ch]">
              Load a starter CV outreach campaign, open any live ecosystem platform from the sidebar, or launch a one-click sample social post with flyer and short promo video.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onSeedStarterData}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F172A] bg-[#EEF2F7] hover:bg-[#E2E8F0] rounded-xl transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{seeding ? 'Loading...' : 'Load starter campaign'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern whitespace-nowrap cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Write cold email</span>
            </button>
          </div>
        </div>
      )}

      {/* Automation Studios Launcher Grid */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">Automation studios</h2>
          <span className="text-xs text-[#64748B]">One-click workflows</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {(
            [
              {
                tab: 'social' as WorkspaceTab,
                icon: Calendar,
                iconBg: 'bg-[#EFF6FF] text-[#1D4ED8]',
                title: 'Social Studio',
                meta: `${socialCount} saved post${socialCount === 1 ? '' : 's'}`,
                desc: 'Flyers, MP4 video & auto-post',
              },
              {
                tab: 'video' as WorkspaceTab,
                icon: Film,
                iconBg: 'bg-[#EEF2FF] text-[#4338CA]',
                title: 'Video & YouTube',
                meta: 'FFmpeg ready',
                desc: 'Clip long videos & Shorts',
              },
              {
                tab: 'office' as WorkspaceTab,
                icon: FileSpreadsheet,
                iconBg: 'bg-[#ECFDF5] text-[#047857]',
                title: 'Office & Data',
                meta: 'Excel · Word · PPT',
                desc: 'Dashboards, decks & speech',
              },
              {
                tab: 'growth' as WorkspaceTab,
                icon: Megaphone,
                iconBg: 'bg-[#FFF7ED] text-[#C2410C]',
                title: 'Ads, SEO & AEO',
                meta: `${growthCount} saved asset${growthCount === 1 ? '' : 's'}`,
                desc: 'Campaigns & AI visibility',
              },
              {
                tab: 'ebooks' as WorkspaceTab,
                icon: BookOpen,
                iconBg: 'bg-[#F0FDFA] text-[#0F766E]',
                title: 'eBook Studio',
                meta: `${ebookCount} eBook${ebookCount === 1 ? '' : 's'}`,
                desc: 'Covers, chapters & PDF',
              },
            ]
          ).map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.tab}
                type="button"
                onClick={() => onNavigate(card.tab)}
                className="text-left surface-card-interactive p-4 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.iconBg}`}>
                    <Icon className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#1D4ED8] group-hover:translate-x-0.5 transition-all" />
                </div>
                <p className="mt-3.5 text-sm font-semibold text-[#0F172A]">{card.title}</p>
                <p className="mt-0.5 text-xs text-[#64748B]">{card.desc}</p>
                <p className="mt-2.5 text-[11px] font-mono text-[#64748B] tabular-nums">{card.meta}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Full RuffNeck Ecosystem Platforms (8) + Agency Services */}
      <ServicesShowcase
        onLaunchService={onLaunchService}
        onOpenPlatform={onOpenPlatform}
      />

      {/* Pipeline Funnel + Recent Emails */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 surface-card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-semibold text-[#0F172A]">Lead pipeline</h2>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
            >
              View all leads
            </button>
          </div>
          <div className="space-y-4">
            {(
              [
                ['New', stageCounts.new, 'bg-slate-400'],
                ['Qualified', stageCounts.qualified, 'bg-sky-500'],
                ['Contacted', stageCounts.contacted, 'bg-blue-600'],
                ['Replied', stageCounts.replied, 'bg-emerald-500'],
                ['Converted', stageCounts.converted, 'bg-teal-700'],
              ] as const
            ).map(([label, count, color]) => {
              const pct = leads.length > 0 ? Math.round((count / maxStage) * 100) : 0;
              return (
                <div key={label}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[#475569] font-medium">{label}</span>
                    <span className="font-mono tabular-nums text-[#0F172A]">{count}</span>
                  </div>
                  <div className="h-2 w-full bg-[#EEF2F7] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${color} rounded-full transition-all duration-300`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-7 surface-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4E8F0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Recent outbound activity</h2>
            <button
              type="button"
              onClick={() => onNavigate('outbox')}
              className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
            >
              Open outbox
            </button>
          </div>
          {recentEmails.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-[#64748B]">No cold emails drafted yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="mt-3 text-sm font-medium text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Draft your first personalized email
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 px-6">Recipient</th>
                    <th className="py-2.5 px-3">Subject</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-6 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7] text-sm">
                  {recentEmails.map((em) => (
                    <tr
                      key={em.id}
                      onClick={() => onOpenEmail(em)}
                      className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-6">
                        <p className="font-medium text-[#0F172A] truncate max-w-[160px]">{em.toName}</p>
                        <p className="text-xs text-[#64748B] truncate max-w-[160px]">{em.company}</p>
                      </td>
                      <td className="py-3 px-3 text-[#475569] truncate max-w-[220px]">{em.subject}</td>
                      <td className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${statusTextColor(em.status)}`}>
                        {capitalize(em.status)}
                      </td>
                      <td className="py-3 px-6 text-right text-xs text-[#64748B] font-mono tabular-nums whitespace-nowrap">
                        {formatShortDate(em.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {recentLeads.length > 0 && (
        <section className="surface-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4E8F0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Recently added leads</h2>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
            >
              Manage leads
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 px-6">Lead</th>
                  <th className="py-2.5 px-3">Company / Platform</th>
                  <th className="py-2.5 px-3">Signal</th>
                  <th className="py-2.5 px-6 text-right">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7] text-sm">
                {recentLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => onOpenLead(lead)}
                    className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-6">
                      <p className="font-medium text-[#0F172A]">{lead.fullName}</p>
                      <p className="text-xs text-[#64748B]">{lead.role || 'Decision Maker'}</p>
                    </td>
                    <td className="py-3 px-3 text-[#475569]">{lead.company}</td>
                    <td className="py-3 px-3 text-xs text-[#475569] truncate max-w-[300px]">
                      {lead.triggerNote || lead.industry || '—'}
                    </td>
                    <td className={`py-3 px-6 text-right text-xs font-medium whitespace-nowrap ${statusTextColor(lead.status)}`}>
                      {capitalize(lead.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
