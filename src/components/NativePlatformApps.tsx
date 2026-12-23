import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  GraduationCap,
  Heart,
  Mail,
  MessageCircle,
  MessageSquare,
  Pin,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Users,
} from 'lucide-react';
import { RUFFNECK_BRAND } from '../brand';
import type { Campaign, Lead, LeadStatus, PlatformItem, WorkspaceTab } from '../types';
import {
  CalloriaNativeApp,
  KanoKekeNativeApp,
  KanoRunNativeApp,
  type PlatformCrudProps,
} from './NativeGamesAndSim';

interface NativePlatformDispatcherProps extends PlatformCrudProps {
  platformId: string;
  leads: Lead[];
  campaigns: Campaign[];
  onUpdateLeadStatus: (id: string, status: LeadStatus) => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

// --- 1. PROSPECTOR NATIVE APP ---
function ProspectorNativeApp({
  leads,
  campaigns,
  onUpdateLeadStatus,
  onNavigateTab,
}: Pick<NativePlatformDispatcherProps, 'leads' | 'campaigns' | 'onUpdateLeadStatus' | 'onNavigateTab'>) {
  const [filter, setFilter] = useState<'all' | LeadStatus>('all');
  const [term, setTerm] = useState('');

  const filtered = useMemo(() => {
    const t = term.trim().toLowerCase();
    return leads.filter((l) => {
      if (filter !== 'all' && l.status !== filter) return false;
      if (t && !`${l.fullName} ${l.company} ${l.industry} ${l.location}`.toLowerCase().includes(t)) {
        return false;
      }
      return true;
    });
  }, [leads, filter, term]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Prospects', val: leads.length },
          { label: 'Qualified', val: leads.filter((l) => l.status === 'qualified').length },
          { label: 'Replied / Hot', val: leads.filter((l) => l.status === 'replied' || l.status === 'converted').length },
          { label: 'Active Campaigns', val: campaigns.filter((c) => c.status === 'active').length },
        ].map((kpi) => (
          <div key={kpi.label} className="surface-card p-4">
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums">{kpi.val}</p>
            <p className="text-xs text-[#64748B]">{kpi.label}</p>
          </div>
        ))}
      </div>

      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">
              RuffNeck Prospector — Built-in Pipeline Desk
            </h3>
            <p className="text-xs text-[#64748B]">
              Manage leads, update deal stages, or launch a live buyer search without leaving this tab.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('prospector')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg btn-primary-modern cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" /> Find New Buyers
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('studio')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E4E8F0] bg-white text-[#0F172A] cursor-pointer hover:bg-[#F8FAFC]"
            >
              <Mail className="w-3.5 h-3.5 text-[#1D4ED8]" /> Email Studio
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Filter prospects by name, company, industry..."
            className="flex-1 px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
          />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | LeadStatus)}
            className="px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
          >
            <option value="all">All stages</option>
            <option value="new">New</option>
            <option value="qualified">Qualified</option>
            <option value="contacted">Contacted</option>
            <option value="replied">Replied</option>
            <option value="converted">Converted</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <p className="text-xs text-[#64748B] py-4 text-center">
            No matching prospects yet. Click “Find New Buyers” or “Needs Radar” to capture real leads.
          </p>
        ) : (
          <div className="divide-y divide-[#E4E8F0]">
            {filtered.slice(0, 12).map((lead) => (
              <div key={lead.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A] truncate">
                    {lead.fullName} <span className="text-[#64748B] font-normal">· {lead.company}</span>
                  </p>
                  <p className="text-xs text-[#64748B] truncate">
                    {lead.industry || 'General'} · {lead.location || 'Nigeria / Remote'}
                  </p>
                </div>
                <select
                  value={lead.status}
                  onChange={(e) => void onUpdateLeadStatus(lead.id, e.target.value as LeadStatus)}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-[#E4E8F0] bg-[#F8FAFC] cursor-pointer"
                >
                  <option value="new">New</option>
                  <option value="qualified">Qualified</option>
                  <option value="contacted">Contacted</option>
                  <option value="replied">Replied</option>
                  <option value="converted">Converted</option>
                  <option value="unsubscribed">Unsubscribed</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// --- 2. EXCHANGE NATIVE APP (DIGITAL MARKETPLACE) ---
function ExchangeNativeApp({ items, onCreateItem, onUpdateItem, onDeleteItem }: PlatformCrudProps) {
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('10000');
  const [category, setCategory] = useState('Digital Service');
  const [desc, setDesc] = useState('');
  const [filterCat, setFilterCat] = useState('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const priceNum = Math.max(0, Math.round(Number(price) || 0));
    await onCreateItem({
      platformId: 'platform-exchange',
      itemType: 'listing',
      title: title.trim(),
      subtitle: desc.trim() || `Order via RuffNeck Exchange — ₦${priceNum.toLocaleString('en-NG')}`,
      category,
      status: 'Live',
      metricValue: priceNum,
      dataJson: JSON.stringify({ priceNgn: priceNum }),
    });
    setTitle('');
    setDesc('');
  };

  const filtered = items.filter((i) => filterCat === 'All' || i.category === filterCat);

  const copyOrderText = async (it: PlatformItem) => {
    const text = `Hi RuffNeck Entertainment, I want to order "${it.title}" (₦${Number(it.metricValue || 0).toLocaleString('en-NG')}) from RuffNeck Exchange.`;
    await navigator.clipboard.writeText(text);
    setCopiedId(it.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <form onSubmit={handleAdd} className="lg:col-span-4 surface-card p-5 space-y-3 h-fit">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[#1D4ED8]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">List Product or Service</h3>
        </div>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Listing title *</span>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. ATS CV + Cover Letter Pack"
            className="mt-1 w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Price (₦)</span>
            <input
              type="number"
              min={0}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full px-2 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
            >
              <option>Digital Service</option>
              <option>eBook / Template</option>
              <option>Course / Training</option>
              <option>Creative Pack</option>
              <option>Data &amp; BI</option>
            </select>
          </label>
        </div>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Short description</span>
          <textarea
            rows={2}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="What buyers receive..."
            className="mt-1 w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
          />
        </label>
        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Publish to Exchange
        </button>
      </form>

      <section className="lg:col-span-8 surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#0F172A]">
            RuffNeck Exchange Storefront ({filtered.length})
          </h3>
          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-[#E4E8F0] rounded-lg"
          >
            <option>All</option>
            <option>Digital Service</option>
            <option>eBook / Template</option>
            <option>Course / Training</option>
            <option>Creative Pack</option>
            <option>Data &amp; BI</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <p className="text-xs text-[#64748B] py-8 text-center">
            Your built-in marketplace is ready. Add your first digital product, template, or service package on the left.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filtered.map((it) => (
              <div
                key={it.id}
                className="p-4 rounded-xl border border-[#E4E8F0] bg-[#F8FAFC] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8]">
                      {it.category}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateItem(it.id, {
                          status: it.status === 'Live' ? 'Paused' : 'Live',
                        })
                      }
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded cursor-pointer ${
                        it.status === 'Live'
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : 'bg-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {it.status}
                    </button>
                  </div>
                  <h4 className="text-sm font-semibold text-[#0F172A]">{it.title}</h4>
                  <p className="text-xs text-[#64748B]">{it.subtitle}</p>
                  <p className="text-base font-bold text-[#0B1220] tabular-nums">
                    ₦{Number(it.metricValue || 0).toLocaleString('en-NG')}
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-[#E4E8F0]">
                  <a
                    href={`https://wa.me/${RUFFNECK_BRAND.whatsappNumber}?text=${encodeURIComponent(`Hi RuffNeck Entertainment, I want to order "${it.title}" (₦${Number(it.metricValue || 0).toLocaleString('en-NG')}) from RuffNeck Exchange.`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#16A34A] text-white rounded-lg hover:bg-[#15803D]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Order
                  </a>
                  <button
                    type="button"
                    onClick={() => void copyOrderText(it)}
                    className="p-1.5 rounded-lg border border-[#E4E8F0] bg-white text-[#475569] cursor-pointer"
                    aria-label="Copy order text"
                  >
                    {copiedId === it.id ? (
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteItem(it.id)}
                    className="p-1.5 text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                    aria-label="Delete listing"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// --- 3. CONNECT NATIVE APP (NETWORKING & PARTNERSHIPS) ---
function ConnectNativeApp({ items, onCreateItem, onUpdateItem, onDeleteItem }: PlatformCrudProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('Mentor / Advisor');
  const [org, setOrg] = useState('');
  const [contact, setContact] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreateItem({
      platformId: 'platform-connect',
      itemType: 'contact',
      title: name.trim(),
      subtitle: `${org.trim() || 'Independent'} · ${contact.trim() || 'No direct contact yet'}`,
      category: role,
      status: 'Open',
      metricValue: 0,
      dataJson: JSON.stringify({ org: org.trim(), contact: contact.trim() }),
    });
    setName('');
    setOrg('');
    setContact('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <form onSubmit={handleAdd} className="lg:col-span-4 surface-card p-5 space-y-3 h-fit">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#1D4ED8]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">Add Network Connection</h3>
        </div>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name *"
          className="w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="w-full px-2.5 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
        >
          <option>Mentor / Advisor</option>
          <option>Strategic Partner</option>
          <option>Investor / Angel</option>
          <option>Developer / Builder</option>
          <option>NGO / Community Leader</option>
        </select>
        <input
          type="text"
          value={org}
          onChange={(e) => setOrg(e.target.value)}
          placeholder="Organization / Startup / Hub"
          className="w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
        />
        <input
          type="text"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Email, WhatsApp, or LinkedIn"
          className="w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
        />
        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Save to RuffNeck Connect
        </button>
      </form>

      <section className="lg:col-span-8 surface-card p-5 space-y-3">
        <h3 className="text-base font-semibold text-[#0F172A]">
          RuffNeck Connect Directory ({items.length})
        </h3>
        {items.length === 0 ? (
          <p className="text-xs text-[#64748B] py-8 text-center">
            Build your private network of mentors, investors, partners, and builders right inside RuffNeck Entertainment App.
          </p>
        ) : (
          <div className="divide-y divide-[#E4E8F0]">
            {items.map((it) => (
              <div key={it.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {it.title}{' '}
                    <span className="ml-1 text-[10px] font-medium px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8]">
                      {it.category}
                    </span>
                  </p>
                  <p className="text-xs text-[#64748B]">{it.subtitle}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={it.status}
                    onChange={(e) => void onUpdateItem(it.id, { status: e.target.value })}
                    className="px-2.5 py-1 text-xs rounded-lg border border-[#E4E8F0] bg-[#F8FAFC] cursor-pointer"
                  >
                    <option>Open</option>
                    <option>Intro Sent</option>
                    <option>Connected</option>
                    <option>Active Partner</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void onDeleteItem(it.id)}
                    className="text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                    aria-label="Delete contact"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// --- 4. SOCIAL HUB NATIVE APP (COMMUNITY WALL) ---
function SocialHubNativeApp({ items, onCreateItem, onUpdateItem, onDeleteItem }: PlatformCrudProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [channel, setChannel] = useState('Tech & AI');
  const [filter, setFilter] = useState('All');

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateItem({
      platformId: 'platform-social-hub',
      itemType: 'post',
      title: title.trim(),
      subtitle: body.trim().slice(0, 230),
      category: channel,
      status: 'Active',
      metricValue: 0,
      dataJson: JSON.stringify({ pinned: false }),
    });
    setTitle('');
    setBody('');
  };

  const togglePin = (it: PlatformItem) => {
    let pinned = false;
    try {
      pinned = Boolean(JSON.parse(it.dataJson || '{}').pinned);
    } catch {
      pinned = false;
    }
    void onUpdateItem(it.id, {
      status: !pinned ? 'Pinned' : 'Active',
      dataJson: JSON.stringify({ pinned: !pinned }),
    });
  };

  const sorted = [...items]
    .filter((i) => filter === 'All' || i.category === filter)
    .sort((a, b) => (a.status === 'Pinned' ? -1 : b.status === 'Pinned' ? 1 : 0));

  return (
    <div className="space-y-4">
      <form onSubmit={handlePost} className="surface-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#1D4ED8]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Post to RuffNeck Social Hub Community Wall
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement, poll question, or spotlight title *"
            className="sm:col-span-3 px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
          />
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="px-2.5 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
          >
            <option>Tech &amp; AI</option>
            <option>EdTech &amp; Careers</option>
            <option>Gaming Lab</option>
            <option>Wins &amp; Feedback</option>
          </select>
        </div>
        <textarea
          rows={2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Share an update, community question, or call for early testers..."
          className="w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Publish Update
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {['All', 'Tech & AI', 'EdTech & Careers', 'Gaming Lab', 'Wins & Feedback'].map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => setFilter(ch)}
            className={`px-3 py-1 text-xs font-medium rounded-lg border cursor-pointer ${
              filter === ch
                ? 'bg-[#0B1220] text-[#38BDF8] border-[#0B1220]'
                : 'bg-white text-[#475569] border-[#E4E8F0]'
            }`}
          >
            {ch}
          </button>
        ))}
      </div>

      {sorted.length === 0 ? (
        <div className="surface-card p-8 text-center text-xs text-[#64748B]">
          No community posts yet. Start a thread above for learners, founders, or gamers.
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((it) => (
            <article key={it.id} className="surface-card p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    {it.status === 'Pinned' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-[#FEF3C7] text-[#92400E]">
                        <Pin className="w-2.5 h-2.5" /> Pinned
                      </span>
                    )}
                    <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-[#EFF6FF] text-[#1D4ED8]">
                      {it.category}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-[#0F172A]">{it.title}</h4>
                  {it.subtitle && <p className="text-xs text-[#475569] mt-0.5">{it.subtitle}</p>}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void onUpdateItem(it.id, { metricValue: (it.metricValue || 0) + 1 })}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg border border-[#E4E8F0] hover:bg-[#FEF2F2] text-[#DC2626] cursor-pointer tabular-nums"
                  >
                    <Heart className="w-3 h-3" /> {it.metricValue || 0}
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePin(it)}
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    aria-label="Toggle pin"
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteItem(it.id)}
                    className="p-1.5 text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                    aria-label="Delete post"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

// --- 5. LMS NATIVE APP (COURSES & PROGRESS TRACKER) ---
interface CourseLesson {
  title: string;
  done: boolean;
}

const STARTER_COURSES = [
  {
    title: 'Practical AI for Nigerian SMEs',
    category: 'AI Literacy',
    lessons: [
      { title: 'AI Basics & Daily Business Workflows', done: false },
      { title: 'Automating WhatsApp Replies & Proposals', done: false },
      { title: 'Creating Flyers, Carousels & Short Videos', done: false },
      { title: 'Data Tracking & Smart Monthly Reporting', done: false },
    ],
  },
  {
    title: 'ATS CV & Interview Mastery',
    category: 'Career Skills',
    lessons: [
      { title: 'Formatting an ATS-Friendly Modern CV', done: false },
      { title: 'Writing Impact Bullet Points With Numbers', done: false },
      { title: 'LinkedIn Profile Optimization for Remote Jobs', done: false },
      { title: 'Confident Virtual & In-Person Interviews', done: false },
    ],
  },
];

function LmsNativeApp({ items, onCreateItem, onUpdateItem, onDeleteItem }: PlatformCrudProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('AI Literacy');
  const [lessonDraft, setLessonDraft] = useState('');

  const createCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const lessons: CourseLesson[] = lessonDraft
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12)
      .map((t) => ({ title: t, done: false }));
    const finalLessons = lessons.length ? lessons : [{ title: 'Module 1: Introduction', done: false }];
    await onCreateItem({
      platformId: 'platform-lms',
      itemType: 'course',
      title: title.trim(),
      subtitle: `${finalLessons.length} modules`,
      category,
      status: 'In Progress',
      metricValue: 0,
      dataJson: JSON.stringify({ lessons: finalLessons }),
    });
    setTitle('');
    setLessonDraft('');
  };

  const loadStarter = async (c: (typeof STARTER_COURSES)[number]) => {
    await onCreateItem({
      platformId: 'platform-lms',
      itemType: 'course',
      title: c.title,
      subtitle: `${c.lessons.length} modules`,
      category: c.category,
      status: 'In Progress',
      metricValue: 0,
      dataJson: JSON.stringify({ lessons: c.lessons }),
    });
  };

  const toggleLesson = (it: PlatformItem, idx: number) => {
    let lessons: CourseLesson[] = [];
    try {
      lessons = JSON.parse(it.dataJson || '{}').lessons || [];
    } catch {
      lessons = [];
    }
    const next = lessons.map((l, i) => (i === idx ? { ...l, done: !l.done } : l));
    const doneCount = next.filter((l) => l.done).length;
    const pct = next.length ? Math.round((doneCount / next.length) * 100) : 0;
    void onUpdateItem(it.id, {
      status: pct === 100 ? 'Completed' : 'In Progress',
      subtitle: `${doneCount}/${next.length} modules completed`,
      metricValue: pct,
      dataJson: JSON.stringify({ lessons: next }),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-4 space-y-4">
        <form onSubmit={createCourse} className="surface-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[#1D4ED8]" />
            <h3 className="text-sm font-semibold text-[#0F172A]">Create LMS Course</h3>
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Course title *"
            className="w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-2.5 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
          >
            <option>AI Literacy</option>
            <option>Career Skills</option>
            <option>Business &amp; BI</option>
            <option>Digital Marketing</option>
            <option>IT Support</option>
          </select>
          <textarea
            rows={4}
            value={lessonDraft}
            onChange={(e) => setLessonDraft(e.target.value)}
            placeholder="One module per line..."
            className="w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Course Track
          </button>
        </form>

        <div className="surface-card p-4 space-y-2">
          <p className="text-xs font-semibold text-[#0F172A]">Quick Starter Tracks</p>
          {STARTER_COURSES.map((sc) => (
            <button
              key={sc.title}
              type="button"
              onClick={() => void loadStarter(sc)}
              className="w-full text-left px-3 py-2 rounded-lg border border-[#E4E8F0] hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/60 text-xs font-medium text-[#0F172A] flex items-center justify-between cursor-pointer"
            >
              <span>{sc.title}</span>
              <Plus className="w-3.5 h-3.5 text-[#1D4ED8]" />
            </button>
          ))}
        </div>
      </div>

      <section className="lg:col-span-8 space-y-4">
        {items.length === 0 ? (
          <div className="surface-card p-10 text-center space-y-2">
            <BookOpen className="w-7 h-7 text-[#1D4ED8] mx-auto" />
            <p className="text-sm font-semibold text-[#0F172A]">Your RuffNeck LMS is ready</p>
            <p className="text-xs text-[#64748B]">
              Create a custom learning path or tap a quick starter track to start checking off modules.
            </p>
          </div>
        ) : (
          items.map((it) => {
            let lessons: CourseLesson[] = [];
            try {
              lessons = JSON.parse(it.dataJson || '{}').lessons || [];
            } catch {
              lessons = [];
            }
            const pct = Math.min(100, Math.max(0, Math.round(it.metricValue || 0)));
            return (
              <article key={it.id} className="surface-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#DCFCE7] text-[#166534]">
                      {it.category} · {it.status}
                    </span>
                    <h4 className="text-base font-semibold text-[#0F172A] mt-1">{it.title}</h4>
                    <p className="text-xs text-[#64748B]">{it.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#0F172A] font-mono tabular-nums">
                      {pct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => void onDeleteItem(it.id)}
                      className="text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                      aria-label="Delete course"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="h-2 bg-[#EEF2F7] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#0D9488] to-[#16A34A] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="space-y-1.5">
                  {lessons.map((l, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleLesson(it, idx)}
                      className="w-full flex items-center gap-2.5 text-left px-3 py-2 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF]/60 border border-[#E4E8F0] cursor-pointer text-xs"
                    >
                      {l.done ? (
                        <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#94A3B8] shrink-0" />
                      )}
                      <span className={l.done ? 'line-through text-[#64748B]' : 'text-[#0F172A]'}>
                        {l.title}
                      </span>
                    </button>
                  ))}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}

export function NativePlatformApp(props: NativePlatformDispatcherProps) {
  const { platformId, items } = props;
  const scopedItems = useMemo(
    () => items.filter((it) => it.platformId === platformId),
    [items, platformId],
  );

  switch (platformId) {
    case 'platform-prospector':
      return (
        <ProspectorNativeApp
          leads={props.leads}
          campaigns={props.campaigns}
          onUpdateLeadStatus={props.onUpdateLeadStatus}
          onNavigateTab={props.onNavigateTab}
        />
      );
    case 'platform-exchange':
      return (
        <ExchangeNativeApp
          items={scopedItems}
          onCreateItem={props.onCreateItem}
          onUpdateItem={props.onUpdateItem}
          onDeleteItem={props.onDeleteItem}
        />
      );
    case 'platform-connect':
      return (
        <ConnectNativeApp
          items={scopedItems}
          onCreateItem={props.onCreateItem}
          onUpdateItem={props.onUpdateItem}
          onDeleteItem={props.onDeleteItem}
        />
      );
    case 'platform-social-hub':
      return (
        <SocialHubNativeApp
          items={scopedItems}
          onCreateItem={props.onCreateItem}
          onUpdateItem={props.onUpdateItem}
          onDeleteItem={props.onDeleteItem}
        />
      );
    case 'platform-lms':
      return (
        <LmsNativeApp
          items={scopedItems}
          onCreateItem={props.onCreateItem}
          onUpdateItem={props.onUpdateItem}
          onDeleteItem={props.onDeleteItem}
        />
      );
    case 'platform-calloria':
      return (
        <CalloriaNativeApp
          items={scopedItems}
          onCreateItem={props.onCreateItem}
          onUpdateItem={props.onUpdateItem}
          onDeleteItem={props.onDeleteItem}
        />
      );
    case 'platform-kano-run':
      return (
        <KanoRunNativeApp
          items={scopedItems}
          onCreateItem={props.onCreateItem}
          onUpdateItem={props.onUpdateItem}
          onDeleteItem={props.onDeleteItem}
        />
      );
    case 'platform-kano-keke':
      return (
        <KanoKekeNativeApp
          items={scopedItems}
          onCreateItem={props.onCreateItem}
          onUpdateItem={props.onUpdateItem}
          onDeleteItem={props.onDeleteItem}
        />
      );
    default:
      return (
        <div className="surface-card p-6 text-center text-xs text-[#64748B]">
          Select one of the 8 RuffNeck platforms above to launch its built-in app.
          <ArrowUpRight className="w-3.5 h-3.5 inline ml-1" />
        </div>
      );
  }
}
