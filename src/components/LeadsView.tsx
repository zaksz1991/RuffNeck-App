import { apiFetch } from '../apiClient';
import { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Upload,
  X,
  Mail,
  Trash2,
  ExternalLink,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { Campaign, GroundedSource, Lead, LeadStatus } from '../types';
import {
  capitalize,
  exportLeadsCsv,
  formatShortDate,
  parseCsvLeads,
  statusTextColor,
} from '../utils';

interface LeadsViewProps {
  leads: Lead[];
  campaigns: Campaign[];
  activeLead: Lead | null;
  onSelectLead: (lead: Lead | null) => void;
  onCreateLead: (lead: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onBulkCreateLeads: (leads: Array<Partial<Lead>>, campaignId: string) => Promise<void>;
  onUpdateLead: (id: string, patch: Partial<Lead>) => Promise<void>;
  onDeleteLead: (id: string) => Promise<void>;
  onComposeForLead: (lead: Lead) => void;
}

const LEAD_STATUSES: Array<{ value: 'all' | LeadStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'replied', label: 'Replied' },
  { value: 'converted', label: 'Converted' },
];

const EMPTY_FORM = {
  fullName: '',
  email: '',
  role: '',
  company: '',
  website: '',
  industry: '',
  location: '',
  companySize: '',
  linkedinUrl: '',
  campaignId: '',
  triggerNote: '',
  status: 'new' as LeadStatus,
};

export function LeadsView({
  leads,
  campaigns,
  activeLead,
  onSelectLead,
  onCreateLead,
  onBulkCreateLeads,
  onUpdateLead,
  onDeleteLead,
  onComposeForLead,
}: LeadsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LeadStatus>('all');
  const [campaignFilter, setCampaignFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Lead drawer research state
  const [researching, setResearching] = useState(false);
  const [researchHooks, setResearchHooks] = useState<string[]>([]);
  const [researchSources, setResearchSources] = useState<GroundedSource[]>([]);
  const [editDraft, setEditDraft] = useState<Partial<Lead>>({});
  const [savingEdit, setSavingEdit] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const campaignNameById = useMemo(
    () => Object.fromEntries(campaigns.map((c) => [c.id, c.name])),
    [campaigns],
  );

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (campaignFilter !== 'all' && l.campaignId !== campaignFilter) return false;
      if (!q) return true;
      return (
        l.fullName.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.role.toLowerCase().includes(q) ||
        l.industry.toLowerCase().includes(q)
      );
    });
  }, [leads, searchQuery, statusFilter, campaignFilter]);

  const openLeadDrawer = (lead: Lead) => {
    onSelectLead(lead);
    setEditDraft({
      fullName: lead.fullName,
      email: lead.email,
      role: lead.role,
      company: lead.company,
      website: lead.website,
      industry: lead.industry,
      location: lead.location,
      companySize: lead.companySize,
      linkedinUrl: lead.linkedinUrl,
      campaignId: lead.campaignId,
      triggerNote: lead.triggerNote,
      researchSummary: lead.researchSummary,
      status: lead.status,
    });
    setResearchHooks([]);
    setResearchSources([]);
    setError(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.company.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const parts = form.fullName.trim().split(/\s+/);
      await onCreateLead({
        campaignId: form.campaignId,
        firstName: parts[0] || '',
        lastName: parts.slice(1).join(' '),
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        company: form.company.trim(),
        website: form.website.trim(),
        role: form.role.trim(),
        industry: form.industry.trim(),
        location: form.location.trim(),
        companySize: form.companySize.trim(),
        linkedinUrl: form.linkedinUrl.trim(),
        triggerNote: form.triggerNote.trim(),
        researchSummary: '',
        sourceUrl: '',
        status: form.status,
      });
      setForm(EMPTY_FORM);
      setShowAddModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add lead.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseCsvLeads(text);
      if (parsed.length === 0) {
        setError('CSV must include header columns including Name and Company (max 50 rows per import).');
        return;
      }
      await onBulkCreateLeads(parsed, campaignFilter !== 'all' ? campaignFilter : '');
      setNotice(`Imported ${parsed.length} leads from CSV.`);
      setTimeout(() => setNotice(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRunResearch = async () => {
    if (!activeLead) return;
    setResearching(true);
    setError(null);
    const camp = campaigns.find((c) => c.id === (editDraft.campaignId || activeLead.campaignId));
    try {
      const res = await apiFetch('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company: editDraft.company || activeLead.company,
          website: editDraft.website || activeLead.website,
          role: editDraft.role || activeLead.role,
          industry: editDraft.industry || activeLead.industry,
          valueProp: camp?.valueProp || '',
        }),
      });
      const data = (await res.json()) as {
        researchSummary?: string;
        triggerNote?: string;
        hooks?: string[];
        sources?: GroundedSource[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Research request failed.');

      const nextSummary = data.researchSummary || '';
      const nextTrigger = data.triggerNote || editDraft.triggerNote || '';
      setEditDraft((prev) => ({
        ...prev,
        researchSummary: nextSummary,
        triggerNote: nextTrigger,
      }));
      setResearchHooks(data.hooks || []);
      setResearchSources(data.sources || []);
      await onUpdateLead(activeLead.id, {
        researchSummary: nextSummary,
        triggerNote: nextTrigger,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to research account.');
    } finally {
      setResearching(false);
    }
  };

  const handleSaveDrawerChanges = async () => {
    if (!activeLead) return;
    setSavingEdit(true);
    setError(null);
    try {
      const fullName = (editDraft.fullName || activeLead.fullName).trim();
      const parts = fullName.split(/\s+/);
      await onUpdateLead(activeLead.id, {
        ...editDraft,
        fullName,
        firstName: parts[0] || '',
        lastName: parts.slice(1).join(' '),
      });
      setNotice('Lead updated.');
      setTimeout(() => setNotice(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update lead.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Leads</h1>
          <p className="mt-1 text-sm text-[#475569]">
            {leads.length} saved prospects across your pipeline. Click any row to edit details or run AI account research.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={() => exportLeadsCsv(filteredLeads, campaignNameById)}
            disabled={filteredLeads.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm btn-primary-modern font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add lead</span>
          </button>
        </div>
      </div>

      {notice && (
        <p className="text-xs font-medium text-[#15803D]">{notice}</p>
      )}
      {error && !activeLead && !showAddModal && (
        <p className="text-xs font-medium text-[#B91C1C]" role="alert">{error}</p>
      )}

      {/* Filter Toolbar */}
      <div className="surface-card p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-md overflow-x-auto">
          {LEAD_STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setStatusFilter(s.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === s.value
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, company, role..."
              className="pl-8 pr-3 py-1.5 text-sm text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md w-full sm:w-56 focus:border-[#1D4ED8] outline-none"
            />
          </div>
          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            aria-label="Filter by campaign"
            className="px-2.5 py-1.5 text-sm text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md max-w-[200px]"
          >
            <option value="all">All campaigns</option>
            <option value="">Unassigned</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Data Grid */}
      <div className="surface-card overflow-hidden">
        {filteredLeads.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#0F172A]">No leads match this view</p>
            <p className="mt-1 text-sm text-[#475569]">
              Add a lead manually, import a CSV file, or discover accounts in Prospector.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E8F0] text-xs font-medium text-[#64748B] bg-[#FAFBFC]">
                  <th className="py-2.5 px-5">Lead</th>
                  <th className="py-2.5 px-3">Company</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Campaign</th>
                  <th className="py-2.5 px-3">Stage</th>
                  <th className="py-2.5 px-3 text-right">Added</th>
                  <th className="py-2.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7] text-sm">
                {filteredLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => openLeadDrawer(lead)}
                    className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-5">
                      <p className="font-medium text-[#0F172A] whitespace-nowrap">{lead.fullName}</p>
                      <p className="text-xs text-[#64748B] truncate max-w-[180px]">
                        {lead.role || 'Decision Maker'}
                      </p>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="text-[#0F172A] whitespace-nowrap">{lead.company}</p>
                      <p className="text-xs text-[#64748B] truncate max-w-[160px]">
                        {lead.industry || lead.location || '—'}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-xs font-mono text-[#475569] truncate max-w-[190px]">
                      {lead.email || 'Missing email'}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[#475569] truncate max-w-[150px]">
                      {campaignNameById[lead.campaignId] || '—'}
                    </td>
                    <td className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap ${statusTextColor(lead.status)}`}>
                      {capitalize(lead.status)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-xs font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                      {formatShortDate(lead.createdAt)}
                    </td>
                    <td
                      className="py-2.5 px-5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onComposeForLead(lead)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Email</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Lead Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
          <div className="surface-card max-w-xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-[#0F172A]">Add new lead</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Full name *</span>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Company *</span>
                  <input
                    type="text"
                    required
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Email</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Role / title</span>
                  <input
                    type="text"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Website</span>
                  <input
                    type="text"
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder="https://company.com"
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Industry</span>
                  <input
                    type="text"
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Location</span>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Campaign</span>
                  <select
                    value={form.campaignId}
                    onChange={(e) => setForm({ ...form, campaignId: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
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
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Personalization trigger / note</span>
                <textarea
                  rows={2}
                  value={form.triggerNote}
                  onChange={(e) => setForm({ ...form, triggerNote: e.target.value })}
                  placeholder="Recent launch, hiring trend, or funding signal..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Save lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slide-over Lead Detail Drawer */}
      {activeLead && (
        <div className="fixed inset-0 z-50 bg-black/25 flex justify-end">
          <div className="bg-white border-l border-[#E4E8F0] w-full max-w-lg h-full overflow-y-auto p-6 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[#0F172A]">{activeLead.fullName}</h2>
                <p className="text-xs text-[#64748B]">
                  {[activeLead.role, activeLead.company].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectLead(null)}
                className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                aria-label="Close lead details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-[#E4E8F0]">
              <button
                type="button"
                onClick={() => onComposeForLead({ ...activeLead, ...editDraft } as Lead)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs btn-primary-modern font-semibold rounded-xl cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Personalize cold email</span>
              </button>
              <button
                type="button"
                onClick={handleRunResearch}
                disabled={researching}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded-md cursor-pointer disabled:opacity-60"
              >
                {researching ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{researching ? 'Researching...' : 'AI Account Research'}</span>
              </button>
              {activeLead.website && (
                <a
                  href={
                    activeLead.website.startsWith('http')
                      ? activeLead.website
                      : `https://${activeLead.website}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
                >
                  <span>Website</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>

            {error && <p className="text-xs text-[#B91C1C]" role="alert">{error}</p>}

            {/* Editable fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-[#64748B]">Full name</span>
                <input
                  type="text"
                  value={editDraft.fullName || ''}
                  onChange={(e) => setEditDraft({ ...editDraft, fullName: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B]">Stage</span>
                <select
                  value={editDraft.status || activeLead.status}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, status: e.target.value as LeadStatus })
                  }
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-[#E4E8F0] rounded-md bg-white"
                >
                  <option value="new">New</option>
                  <option value="qualified">Qualified</option>
                  <option value="contacted">Contacted</option>
                  <option value="replied">Replied</option>
                  <option value="converted">Converted</option>
                  <option value="unsubscribed">Unsubscribed</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B]">Email</span>
                <input
                  type="email"
                  value={editDraft.email || ''}
                  onChange={(e) => setEditDraft({ ...editDraft, email: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B]">Role</span>
                <input
                  type="text"
                  value={editDraft.role || ''}
                  onChange={(e) => setEditDraft({ ...editDraft, role: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B]">Company</span>
                <input
                  type="text"
                  value={editDraft.company || ''}
                  onChange={(e) => setEditDraft({ ...editDraft, company: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B]">Campaign</span>
                <select
                  value={editDraft.campaignId || ''}
                  onChange={(e) => setEditDraft({ ...editDraft, campaignId: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-[#E4E8F0] rounded-md bg-white"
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

            <label className="block">
              <span className="text-xs text-[#64748B]">Trigger / personalization hook</span>
              <textarea
                rows={2}
                value={editDraft.triggerNote || ''}
                onChange={(e) => setEditDraft({ ...editDraft, triggerNote: e.target.value })}
                className="mt-1 w-full px-2.5 py-1.5 text-sm border border-[#E4E8F0] rounded-md"
              />
            </label>

            <label className="block">
              <span className="text-xs text-[#64748B]">Account research brief</span>
              <textarea
                rows={4}
                value={editDraft.researchSummary || ''}
                onChange={(e) => setEditDraft({ ...editDraft, researchSummary: e.target.value })}
                placeholder="Click AI Account Research above to pull live web findings."
                className="mt-1 w-full px-2.5 py-1.5 text-sm border border-[#E4E8F0] rounded-md leading-relaxed"
              />
            </label>

            {researchHooks.length > 0 && (
              <div className="bg-[#F8FAFC] border border-[#E4E8F0] rounded-md p-3.5 space-y-2">
                <p className="text-xs font-semibold text-[#0F172A]">Suggested opening hooks</p>
                {researchHooks.map((hook, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setEditDraft((prev) => ({ ...prev, triggerNote: hook }))}
                    className="block w-full text-left text-xs text-[#475569] hover:text-[#1D4ED8] py-1 cursor-pointer"
                  >
                    {idx + 1}. {hook}
                  </button>
                ))}
              </div>
            )}

            {researchSources.length > 0 && (
              <div className="text-xs space-y-1">
                <p className="font-medium text-[#64748B]">Research sources</p>
                {researchSources.map((s) => (
                  <a
                    key={s.url}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[#1D4ED8] hover:underline truncate"
                  >
                    <span className="truncate">{s.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            )}

            <div className="mt-auto pt-4 border-t border-[#E4E8F0] flex items-center justify-between">
              <button
                type="button"
                onClick={async () => {
                  await onDeleteLead(activeLead.id);
                  onSelectLead(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Delete lead</span>
              </button>
              <button
                type="button"
                onClick={handleSaveDrawerChanges}
                disabled={savingEdit}
                className="px-4 py-2 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl cursor-pointer"
              >
                {savingEdit ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
