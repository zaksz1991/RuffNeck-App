import { apiFetch } from '../apiClient';
import { useState } from 'react';
import { Plus, X, Trash2, Loader2, Wand2, Mail } from 'lucide-react';
import type {
  Campaign,
  CampaignStatus,
  EmailRecord,
  EmailTone,
  Lead,
} from '../types';
import { capitalize, statusTextColor } from '../utils';

interface CampaignsViewProps {
  campaigns: Campaign[];
  leads: Lead[];
  emails: EmailRecord[];
  onCreateCampaign: (
    data: Omit<Campaign, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onUpdateCampaign: (id: string, patch: Partial<Campaign>) => Promise<void>;
  onDeleteCampaign: (id: string) => Promise<void>;
  onOpenStudioWithCampaign: (campaign: Campaign) => void;
}

const DEFAULT_DRAFT: Omit<Campaign, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
  name: '',
  targetIndustry: '',
  targetRole: '',
  targetRegion: '',
  companySize: '50-250 employees',
  valueProp: '',
  ctaGoal: 'Open to a brief 15-minute intro call next week?',
  tone: 'direct',
  status: 'active',
  step1Subject: 'quick idea for {{company}}',
  step1Body:
    'Hi {{firstName}},\n\nNoticed {{trigger}} at {{company}}.\n\n[Connect your offer to their priority here.]\n\nOpen to a quick 15-minute chat next week?',
  step2Subject: 're: quick idea for {{company}}',
  step2Body:
    'Hi {{firstName}},\n\nSharing one concrete angle relevant to {{role}} teams managing similar priorities at {{company}}.\n\nWorth a brief look?',
  step3Subject: 'closing the loop',
  step3Body:
    'Hi {{firstName}},\n\nLooks like timing may not be right at {{company}} — happy to reconnect later in the quarter if priorities shift.',
};

export function CampaignsView({
  campaigns,
  leads,
  emails,
  onCreateCampaign,
  onUpdateCampaign,
  onDeleteCampaign,
  onOpenStudioWithCampaign,
}: CampaignsViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [form, setForm] = useState(DEFAULT_DRAFT);
  const [activeStepTab, setActiveStepTab] = useState<1 | 2 | 3>(1);
  const [saving, setSaving] = useState(false);
  const [generatingSeq, setGeneratingSeq] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openNew = () => {
    setEditingId(null);
    setForm(DEFAULT_DRAFT);
    setActiveStepTab(1);
    setError(null);
    setShowEditor(true);
  };

  const openEdit = (c: Campaign) => {
    setEditingId(c.id);
    setForm({
      name: c.name,
      targetIndustry: c.targetIndustry,
      targetRole: c.targetRole,
      targetRegion: c.targetRegion,
      companySize: c.companySize,
      valueProp: c.valueProp,
      ctaGoal: c.ctaGoal,
      tone: c.tone,
      status: c.status,
      step1Subject: c.step1Subject,
      step1Body: c.step1Body,
      step2Subject: c.step2Subject,
      step2Body: c.step2Body,
      step3Subject: c.step3Subject,
      step3Body: c.step3Body,
    });
    setActiveStepTab(1);
    setError(null);
    setShowEditor(true);
  };

  const handleGenerateSequence = async () => {
    if (!form.valueProp.trim()) {
      setError('Add a value proposition before generating sequence templates.');
      return;
    }
    setGeneratingSeq(true);
    setError(null);
    try {
      const res = await apiFetch('/api/ai/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'sequence',
          targetIndustry: form.targetIndustry,
          targetRole: form.targetRole,
          valueProp: form.valueProp,
          ctaGoal: form.ctaGoal,
          tone: form.tone,
        }),
      });
      const data = (await res.json()) as {
        step1Subject?: string;
        step1Body?: string;
        step2Subject?: string;
        step2Body?: string;
        step3Subject?: string;
        step3Body?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Sequence generation failed.');
      setForm((prev) => ({
        ...prev,
        step1Subject: data.step1Subject || prev.step1Subject,
        step1Body: data.step1Body || prev.step1Body,
        step2Subject: data.step2Subject || prev.step2Subject,
        step2Body: data.step2Body || prev.step2Body,
        step3Subject: data.step3Subject || prev.step3Subject,
        step3Body: data.step3Body || prev.step3Body,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate sequence.');
    } finally {
      setGeneratingSeq(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        await onUpdateCampaign(editingId, form);
      } else {
        await onCreateCampaign(form);
      }
      setShowEditor(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save campaign.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Campaigns</h1>
          <p className="mt-1 text-sm text-[#475569]">
            Define ideal customer profiles, value propositions, and 3-step cold email templates.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm btn-primary-modern font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New campaign</span>
        </button>
      </div>

      {campaigns.length === 0 ? (
        <div className="surface-card px-6 py-14 text-center">
          <h2 className="text-sm font-semibold text-[#0F172A]">No outreach campaigns yet</h2>
          <p className="mt-1 text-sm text-[#475569] max-w-md mx-auto">
            Create your first campaign to anchor your target ICP and generate a personalized 3-step sequence.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-5 px-4 py-2 text-sm btn-primary-modern font-semibold rounded-xl cursor-pointer"
          >
            Create campaign
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {campaigns.map((c) => {
            const leadCount = leads.filter((l) => l.campaignId === c.id).length;
            const sentCount = emails.filter(
              (e) =>
                e.campaignId === c.id &&
                (e.status === 'sent' || e.status === 'replied' || e.status === 'bounced'),
            ).length;
            const replyCount = emails.filter(
              (e) => e.campaignId === c.id && e.status === 'replied',
            ).length;

            return (
              <article
                key={c.id}
                className="surface-card p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-[#0F172A]">{c.name}</h2>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {[c.targetIndustry, c.targetRole, c.targetRegion]
                          .filter(Boolean)
                          .join(' · ') || 'General outbound'}
                      </p>
                    </div>
                    <span className={`text-xs font-medium shrink-0 ${statusTextColor(c.status)}`}>
                      {capitalize(c.status)}
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-[#475569] leading-relaxed line-clamp-2">
                    {c.valueProp || 'No value proposition added yet.'}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#E4E8F0] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-5 text-xs text-[#475569]">
                    <span>
                      <strong className="font-mono tabular-nums text-[#0F172A]">{leadCount}</strong> leads
                    </span>
                    <span>
                      <strong className="font-mono tabular-nums text-[#0F172A]">{sentCount}</strong> sent
                    </span>
                    <span>
                      <strong className="font-mono tabular-nums text-[#0F172A]">{replyCount}</strong> replies
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                    >
                      Edit sequence
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenStudioWithCampaign(c)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Compose</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Editor Modal */}
      {showEditor && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
          <div className="surface-card max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-[#0F172A]">
                {editingId ? 'Edit campaign' : 'New outreach campaign'}
              </h2>
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                aria-label="Close editor"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-[#475569]">Campaign name *</span>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Q1 Series B RevOps Leaders"
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Target industry</span>
                  <input
                    type="text"
                    value={form.targetIndustry}
                    onChange={(e) => setForm({ ...form, targetIndustry: e.target.value })}
                    placeholder="e.g. B2B SaaS"
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Target role</span>
                  <input
                    type="text"
                    value={form.targetRole}
                    onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                    placeholder="e.g. VP of Revenue"
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#475569]">Region</span>
                  <input
                    type="text"
                    value={form.targetRegion}
                    onChange={(e) => setForm({ ...form, targetRegion: e.target.value })}
                    placeholder="e.g. UK & North America"
                    className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-[#475569]">Tone</span>
                    <select
                      value={form.tone}
                      onChange={(e) => setForm({ ...form, tone: e.target.value as EmailTone })}
                      className="mt-1 w-full px-2.5 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
                    >
                      <option value="direct">Direct</option>
                      <option value="consultative">Consultative</option>
                      <option value="warm">Warm</option>
                      <option value="executive">Executive</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#475569]">Status</span>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value as CampaignStatus })
                      }
                      className="mt-1 w-full px-2.5 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
                    >
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Value proposition *</span>
                <textarea
                  rows={3}
                  required
                  value={form.valueProp}
                  onChange={(e) => setForm({ ...form, valueProp: e.target.value })}
                  placeholder="Describe the concrete problem you solve and outcome you deliver."
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Primary call-to-action</span>
                <input
                  type="text"
                  value={form.ctaGoal}
                  onChange={(e) => setForm({ ...form, ctaGoal: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>

              {/* Sequence Steps */}
              <div className="pt-4 border-t border-[#E4E8F0] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-md">
                    {([1, 2, 3] as const).map((step) => (
                      <button
                        key={step}
                        type="button"
                        onClick={() => setActiveStepTab(step)}
                        className={`px-3 py-1 text-xs font-medium rounded cursor-pointer ${
                          activeStepTab === step
                            ? 'bg-white text-[#0F172A] shadow-xs'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        Step {step}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateSequence}
                    disabled={generatingSeq}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md cursor-pointer disabled:opacity-60"
                  >
                    {generatingSeq ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{generatingSeq ? 'Drafting sequence...' : 'Draft 3 steps with AI'}</span>
                  </button>
                </div>

                <p className="text-xs text-[#64748B]">
                  Tokens supported: <code className="font-mono text-[#0F172A]">{'{{firstName}}'}</code>,{' '}
                  <code className="font-mono text-[#0F172A]">{'{{company}}'}</code>,{' '}
                  <code className="font-mono text-[#0F172A]">{'{{role}}'}</code>,{' '}
                  <code className="font-mono text-[#0F172A]">{'{{trigger}}'}</code>
                </p>

                {activeStepTab === 1 && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={form.step1Subject}
                      onChange={(e) => setForm({ ...form, step1Subject: e.target.value })}
                      placeholder="Step 1 subject template"
                      className="w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                    />
                    <textarea
                      rows={5}
                      value={form.step1Body}
                      onChange={(e) => setForm({ ...form, step1Body: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md font-sans"
                    />
                  </div>
                )}
                {activeStepTab === 2 && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={form.step2Subject}
                      onChange={(e) => setForm({ ...form, step2Subject: e.target.value })}
                      placeholder="Step 2 follow-up subject"
                      className="w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                    />
                    <textarea
                      rows={5}
                      value={form.step2Body}
                      onChange={(e) => setForm({ ...form, step2Body: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md font-sans"
                    />
                  </div>
                )}
                {activeStepTab === 3 && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={form.step3Subject}
                      onChange={(e) => setForm({ ...form, step3Subject: e.target.value })}
                      placeholder="Step 3 close-the-loop subject"
                      className="w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                    />
                    <textarea
                      rows={5}
                      value={form.step3Body}
                      onChange={(e) => setForm({ ...form, step3Body: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md font-sans"
                    />
                  </div>
                )}
              </div>

              {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

              <div className="flex items-center justify-between pt-3 border-t border-[#E4E8F0]">
                {editingId ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteCampaign(editingId);
                      setShowEditor(false);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete campaign</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowEditor(false)}
                    className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {saving ? 'Saving...' : editingId ? 'Save campaign' : 'Create campaign'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
