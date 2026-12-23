import { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  FolderKanban,
  Mail,
  MessageSquare,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../apiClient';
import { RUFFNECK_BRAND } from '../brand';
import type {
  ActivityLog,
  BrandAsset,
  BrandAssetKind,
  ClientProject,
  ClientProjectStatus,
  TeamMember,
  TeamRole,
} from '../types';
import { capitalize, formatShortDate } from '../utils';

interface OperationsHubViewProps {
  brandAssets: BrandAsset[];
  clientProjects: ClientProject[];
  teamMembers: TeamMember[];
  activityLogs: ActivityLog[];
  onCreateBrandAsset: (data: Omit<BrandAsset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteBrandAsset: (id: string) => Promise<void>;
  onCreateProject: (data: Omit<ClientProject, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateProject: (id: string, patch: Partial<Pick<ClientProject, 'status' | 'feedbackNote' | 'deliverableUrl'>>) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onCreateTeamMember: (data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateTeamMember: (id: string, patch: Partial<Pick<TeamMember, 'role' | 'approvalRequired' | 'status'>>) => Promise<void>;
  onDeleteTeamMember: (id: string) => Promise<void>;
}

type HubTab = 'integrations' | 'brandkit' | 'portal' | 'team';

interface IntegrationsStatus {
  gemini: boolean;
  resendEmail: boolean;
  whatsappCloud: boolean;
  paystack: boolean;
  vtpass?: boolean;
  ga4: boolean;
  persistentEncryption: boolean;
  oauth: { youtube: boolean; linkedin: boolean; x: boolean; meta: boolean };
}

interface SchedulerJobItem {
  id: string;
  platform: string;
  caption: string;
  scheduledForIso: string;
  status: string;
  publishedUrl?: string;
  error?: string;
}

const PROJECT_STATUSES: ClientProjectStatus[] = [
  'brief',
  'in_progress',
  'review',
  'approved',
  'delivered',
];

const ASSET_KINDS: Array<{ id: BrandAssetKind; label: string }> = [
  { id: 'color', label: 'Brand Color' },
  { id: 'font', label: 'Typography' },
  { id: 'logo_url', label: 'Logo URL' },
  { id: 'tagline', label: 'Tagline' },
  { id: 'cta', label: 'Approved CTA' },
  { id: 'testimonial', label: 'Testimonial' },
];

export function OperationsHubView({
  brandAssets,
  clientProjects,
  teamMembers,
  activityLogs,
  onCreateBrandAsset,
  onDeleteBrandAsset,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onCreateTeamMember,
  onUpdateTeamMember,
  onDeleteTeamMember,
}: OperationsHubViewProps) {
  const [tab, setTab] = useState<HubTab>('integrations');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Integrations & Scheduler state
  const [status, setStatus] = useState<IntegrationsStatus | null>(null);
  const [jobs, setJobs] = useState<SchedulerJobItem[]>([]);
  const [loadingOps, setLoadingOps] = useState(false);

  // Direct test/send forms
  const [mailTo, setMailTo] = useState('');
  const [mailSubject, setMailSubject] = useState('');
  const [mailBody, setMailBody] = useState('');
  const [waPhone, setWaPhone] = useState('+234');
  const [waMsg, setWaMsg] = useState('');
  const [payEmail, setPayEmail] = useState('');
  const [payAmount, setPayAmount] = useState('25000');
  const [payLabel, setPayLabel] = useState('BI Dashboard Package');
  const [payUrl, setPayUrl] = useState<string | null>(null);
  const [sendingAction, setSendingAction] = useState<string | null>(null);

  // Brand Kit form
  const [assetKind, setAssetKind] = useState<BrandAssetKind>('color');
  const [assetLabel, setAssetLabel] = useState('');
  const [assetValue, setAssetValue] = useState('');
  const [assetNotes, setAssetNotes] = useState('');

  // Client Portal form
  const [projTitle, setProjTitle] = useState('');
  const [projClient, setProjClient] = useState('');
  const [projEmail, setProjEmail] = useState('');
  const [projService, setProjService] = useState('Data Science & Analysis');
  const [projPrice, setProjPrice] = useState('₦150,000');
  const [projUrl, setProjUrl] = useState('');

  // Team form
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<TeamRole>('analyst');
  const [memberApproval, setMemberApproval] = useState(true);

  const loadOpsStatus = async () => {
    setLoadingOps(true);
    try {
      const [sResp, jResp] = await Promise.all([
        apiFetch('/api/integrations/status'),
        apiFetch('/api/scheduler/jobs'),
      ]);
      if (sResp.ok) setStatus((await sResp.json()) as IntegrationsStatus);
      if (jResp.ok) {
        const d = (await jResp.json()) as { jobs?: SchedulerJobItem[] };
        setJobs(d.jobs || []);
      }
    } finally {
      setLoadingOps(false);
    }
  };

  useEffect(() => {
    void loadOpsStatus();
  }, []);

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingAction('email');
    setError(null);
    setNotice(null);
    try {
      const resp = await apiFetch('/api/integrations/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: mailTo.trim(), subject: mailSubject.trim(), body: mailBody.trim() }),
      });
      const data = (await resp.json()) as { ok?: boolean; id?: string; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Could not send email.');
      setNotice(`Email sent via Resend (ID: ${data.id || 'queued'}).`);
      setMailSubject('');
      setMailBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email failed.');
    } finally {
      setSendingAction(null);
    }
  };

  const handleSendWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingAction('wa');
    setError(null);
    setNotice(null);
    try {
      const resp = await apiFetch('/api/integrations/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toPhone: waPhone.trim(), message: waMsg.trim() }),
      });
      const data = (await resp.json()) as { ok?: boolean; id?: string; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Could not send WhatsApp message.');
      setNotice(`WhatsApp message sent (ID: ${data.id || 'ok'}).`);
      setWaMsg('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'WhatsApp failed.');
    } finally {
      setSendingAction(null);
    }
  };

  const handleCreateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingAction('pay');
    setError(null);
    setNotice(null);
    setPayUrl(null);
    try {
      const resp = await apiFetch('/api/integrations/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: payEmail.trim(),
          amountNgn: Number(payAmount),
          referenceLabel: payLabel.trim(),
        }),
      });
      const data = (await resp.json()) as { authorizationUrl?: string; reference?: string; error?: string };
      if (!resp.ok || !data.authorizationUrl) {
        throw new Error(data.error || 'Could not create payment link.');
      }
      setPayUrl(data.authorizationUrl);
      setNotice(`Paystack checkout link ready (ref: ${data.reference}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment initialization failed.');
    } finally {
      setSendingAction(null);
    }
  };

  const handleCancelJob = async (id: string) => {
    const resp = await apiFetch(`/api/scheduler/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (resp.ok) {
      setNotice('Cancelled queued scheduled post.');
      void loadOpsStatus();
    }
  };

  const statusItems = status
    ? [
        { label: 'Gemini AI Engine', ok: status.gemini, hint: 'GEMINI_API_KEY' },
        { label: 'Encrypted Persistence', ok: status.persistentEncryption, hint: 'OAUTH_ENCRYPTION_KEY' },
        { label: 'Resend Direct Email', ok: status.resendEmail, hint: 'RESEND_API_KEY' },
        { label: 'WhatsApp Cloud API', ok: status.whatsappCloud, hint: 'WHATSAPP_ACCESS_TOKEN' },
        { label: 'Paystack Payments', ok: status.paystack, hint: 'PAYSTACK_SECRET_KEY' },
        { label: 'VTpass Data / VTU', ok: Boolean(status.vtpass), hint: 'VTPASS_API_KEY' },
        { label: 'Google Analytics 4', ok: status.ga4, hint: 'GA4_MEASUREMENT_ID' },
        { label: 'YouTube OAuth', ok: status.oauth.youtube, hint: 'YOUTUBE_CLIENT_ID' },
        { label: 'LinkedIn / X / Meta OAuth', ok: status.oauth.linkedin || status.oauth.x || status.oauth.meta, hint: 'Social OAuth keys' },
      ]
    : [];

  return (
    <div className="space-y-6 animate-view-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Operations &amp; Enterprise Hub
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Manage integrations, background auto-publishing, brand kit assets, client deliverables, team roles, and audit trail.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOpsStatus()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#BFDBFE] rounded-xl cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingOps ? 'animate-spin' : ''}`} />
          <span>Refresh status</span>
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E6EBF3] rounded-xl w-fit">
        {(
          [
            ['integrations', 'Integrations & Queue', ShieldCheck],
            ['brandkit', `Brand Kit (${brandAssets.length})`, Palette],
            ['portal', `Client Portal (${clientProjects.length})`, FolderKanban],
            ['team', `Team & Audit (${teamMembers.length})`, Users],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setError(null);
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-all whitespace-nowrap ${
              tab === id ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {notice && (
        <div className="px-4 py-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="px-4 py-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl">
          {error}
        </div>
      )}

      {/* TAB 1: Integrations & Scheduler */}
      {tab === 'integrations' && (
        <div className="space-y-6">
          <section className="surface-card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">Live Provider Readiness</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {statusItems.map((item) => (
                <div
                  key={item.label}
                  className="p-3.5 rounded-xl border border-[#E4E8F0] bg-[#F8FAFC] flex items-start gap-2.5"
                >
                  {item.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0F172A]">{item.label}</p>
                    <p className="text-[11px] font-mono text-[#64748B] truncate">
                      {item.ok ? 'Active' : `Add ${item.hint}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <form onSubmit={handleSendEmail} className="surface-card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#1D4ED8]" />
                <h3 className="text-sm font-semibold text-[#0F172A]">Direct Email (Resend)</h3>
              </div>
              <input
                type="email"
                required
                value={mailTo}
                onChange={(e) => setMailTo(e.target.value)}
                placeholder="recipient@company.com"
                className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
              />
              <input
                type="text"
                required
                value={mailSubject}
                onChange={(e) => setMailSubject(e.target.value)}
                placeholder="Subject line"
                className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
              />
              <textarea
                rows={3}
                required
                value={mailBody}
                onChange={(e) => setMailBody(e.target.value)}
                placeholder="Plain text outreach message..."
                className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
              />
              <button
                type="submit"
                disabled={sendingAction === 'email'}
                className="w-full px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer disabled:opacity-60"
              >
                {sendingAction === 'email' ? 'Sending...' : 'Send Direct Email'}
              </button>
            </form>

            <form onSubmit={handleSendWhatsApp} className="surface-card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-semibold text-[#0F172A]">WhatsApp Cloud API</h3>
              </div>
              <input
                type="tel"
                required
                value={waPhone}
                onChange={(e) => setWaPhone(e.target.value)}
                placeholder="+2348033807856"
                className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
              />
              <textarea
                rows={5}
                required
                value={waMsg}
                onChange={(e) => setWaMsg(e.target.value)}
                placeholder="Follow-up or booking message..."
                className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
              />
              <button
                type="submit"
                disabled={sendingAction === 'wa'}
                className="w-full px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer disabled:opacity-60"
              >
                {sendingAction === 'wa' ? 'Sending...' : 'Send WhatsApp Message'}
              </button>
            </form>

            <form onSubmit={handleCreateCheckout} className="surface-card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-semibold text-[#0F172A]">Paystack Checkout Link</h3>
              </div>
              <input
                type="email"
                required
                value={payEmail}
                onChange={(e) => setPayEmail(e.target.value)}
                placeholder="buyer@email.com"
                className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
              />
              <input
                type="number"
                required
                min={100}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Amount (NGN)"
                className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
              />
              <input
                type="text"
                required
                value={payLabel}
                onChange={(e) => setPayLabel(e.target.value)}
                placeholder="Offer name (e.g., CV Revamp)"
                className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
              />
              <button
                type="submit"
                disabled={sendingAction === 'pay'}
                className="w-full px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer disabled:opacity-60"
              >
                {sendingAction === 'pay' ? 'Creating link...' : 'Generate Checkout Link'}
              </button>
              {payUrl && (
                <a
                  href={payUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-xs text-[#1D4ED8] hover:underline truncate"
                >
                  {payUrl}
                </a>
              )}
            </form>
          </div>

          <section className="surface-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#1D4ED8]" />
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Background Auto-Publish Queue ({jobs.length})
                </h2>
              </div>
              <span className="text-[11px] font-mono text-[#64748B]">Server ticks every 60s</span>
            </div>
            {jobs.length === 0 ? (
              <p className="text-xs text-[#64748B] py-4">
                No scheduled jobs queued yet. Queue any post directly from Social Studio for hands-free publishing.
              </p>
            ) : (
              <div className="divide-y divide-[#EEF2F7]">
                {jobs.map((job) => (
                  <div key={job.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0F172A]">
                        {capitalize(job.platform)} · {job.status.toUpperCase()}
                      </p>
                      <p className="text-[#475569] truncate max-w-md">{job.caption}</p>
                      <p className="text-[11px] font-mono text-[#64748B]">
                        Due: {new Date(job.scheduledForIso).toLocaleString()}
                        {job.error ? ` · ${job.error}` : ''}
                      </p>
                    </div>
                    {job.status === 'queued' && (
                      <button
                        type="button"
                        onClick={() => void handleCancelJob(job.id)}
                        className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Brand Kit & Creative Asset Library */}
      {tab === 'brandkit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!assetLabel.trim() || !assetValue.trim()) return;
              await onCreateBrandAsset({
                kind: assetKind,
                label: assetLabel.trim(),
                value: assetValue.trim(),
                notes: assetNotes.trim(),
              });
              setAssetLabel('');
              setAssetValue('');
              setAssetNotes('');
              setNotice('Saved brand asset to your central library.');
            }}
            className="lg:col-span-4 surface-card p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-[#0F172A]">Add Brand Kit Asset</h2>
            <select
              value={assetKind}
              onChange={(e) => setAssetKind(e.target.value as BrandAssetKind)}
              className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg bg-white"
            >
              {ASSET_KINDS.map((k) => (
                <option key={k.id} value={k.id}>{k.label}</option>
              ))}
            </select>
            <input
              type="text"
              required
              value={assetLabel}
              onChange={(e) => setAssetLabel(e.target.value)}
              placeholder="Label (e.g., Primary Navy)"
              className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
            />
            <textarea
              rows={3}
              required
              value={assetValue}
              onChange={(e) => setAssetValue(e.target.value)}
              placeholder={assetKind === 'color' ? '#0B1220' : assetKind === 'logo_url' ? 'https://...' : 'Approved text or quote'}
              className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
            />
            <input
              type="text"
              value={assetNotes}
              onChange={(e) => setAssetNotes(e.target.value)}
              placeholder="Usage note (optional)"
              className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save to Brand Kit</span>
            </button>
          </form>

          <section className="lg:col-span-8 surface-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Central Brand Assets</h2>
            {brandAssets.length === 0 ? (
              <p className="text-xs text-[#64748B] py-8 text-center">
                Store your official hex colors, fonts, logos, approved CTAs, and client testimonials here.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {brandAssets.map((a) => (
                  <div key={a.id} className="p-4 rounded-xl border border-[#E4E8F0] bg-[#F8FAFC] flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#1D4ED8]">
                          {a.kind.replace('_', ' ')}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void copyText(a.id, a.value)}
                            className="p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                            aria-label="Copy value"
                          >
                            {copiedId === a.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteBrandAsset(a.id)}
                            className="p-1 text-rose-600 hover:text-rose-800 cursor-pointer"
                            aria-label="Delete asset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-[#0F172A] mt-1">{a.label}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        {a.kind === 'color' && /^#[0-9a-f]{3,8}$/i.test(a.value) && (
                          <span
                            className="w-5 h-5 rounded border border-black/10 shrink-0"
                            style={{ backgroundColor: a.value }}
                          />
                        )}
                        <p className="text-xs text-[#334155] break-all">{a.value}</p>
                      </div>
                    </div>
                    {a.notes && <p className="text-[11px] text-[#64748B]">{a.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: Client Portal & Approvals */}
      {tab === 'portal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!projTitle.trim() || !projClient.trim()) return;
              await onCreateProject({
                title: projTitle.trim(),
                clientName: projClient.trim(),
                clientEmail: projEmail.trim(),
                serviceType: projService,
                priceLabel: projPrice.trim(),
                deliverableUrl: projUrl.trim().startsWith('https://') ? projUrl.trim() : '',
                feedbackNote: '',
                status: 'brief',
              });
              setProjTitle('');
              setProjClient('');
              setProjEmail('');
              setProjUrl('');
              setNotice('Created client engagement in portal.');
            }}
            className="lg:col-span-4 surface-card p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-[#0F172A]">New Client Engagement</h2>
            <input
              type="text"
              required
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="Project title (e.g., Q1 Sales BI Dashboard)"
              className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
            />
            <input
              type="text"
              required
              value={projClient}
              onChange={(e) => setProjClient(e.target.value)}
              placeholder="Client name / company"
              className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
            />
            <input
              type="email"
              value={projEmail}
              onChange={(e) => setProjEmail(e.target.value)}
              placeholder="client@company.com"
              className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
            />
            <select
              value={projService}
              onChange={(e) => setProjService(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg bg-white"
            >
              {RUFFNECK_BRAND.services.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input
              type="text"
              value={projPrice}
              onChange={(e) => setProjPrice(e.target.value)}
              placeholder="Fee (e.g., ₦150,000)"
              className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
            />
            <input
              type="url"
              value={projUrl}
              onChange={(e) => setProjUrl(e.target.value)}
              placeholder="https:// deliverable link (optional)"
              className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Client Project</span>
            </button>
          </form>

          <section className="lg:col-span-8 surface-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Active Client Projects &amp; Approvals</h2>
            {clientProjects.length === 0 ? (
              <p className="text-xs text-[#64748B] py-8 text-center">
                Track deliverables, approval stages, client feedback, and share status updates from one hub.
              </p>
            ) : (
              <div className="space-y-3">
                {clientProjects.map((p) => (
                  <div key={p.id} className="p-4 rounded-xl border border-[#E4E8F0] bg-[#F8FAFC] space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#0F172A]">{p.title}</p>
                        <p className="text-xs text-[#64748B]">
                          {p.clientName} · {p.serviceType} · {p.priceLabel || 'Custom'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={p.status}
                          onChange={(e) =>
                            void onUpdateProject(p.id, { status: e.target.value as ClientProjectStatus })
                          }
                          className="px-2.5 py-1 text-xs font-semibold border border-[#E4E8F0] rounded-lg bg-white"
                        >
                          {PROJECT_STATUSES.map((st) => (
                            <option key={st} value={st}>{capitalize(st.replace('_', ' '))}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            void copyText(
                              p.id,
                              `Project Update — ${p.title}\nClient: ${p.clientName}\nStatus: ${capitalize(p.status.replace('_', ' '))}${p.deliverableUrl ? `\nDeliverable: ${p.deliverableUrl}` : ''}\n— ${RUFFNECK_BRAND.brandName}`,
                            )
                          }
                          className="px-2.5 py-1 text-xs font-medium text-[#1D4ED8] bg-white border border-[#E4E8F0] rounded-lg cursor-pointer"
                        >
                          {copiedId === p.id ? 'Copied' : 'Copy Update'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteProject(p.id)}
                          className="p-1 text-rose-600 hover:text-rose-800 cursor-pointer"
                          aria-label="Delete project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {p.deliverableUrl && p.deliverableUrl.startsWith('https://') && (
                      <a
                        href={p.deliverableUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-xs text-[#1D4ED8] hover:underline"
                      >
                        Deliverable: {p.deliverableUrl}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: Team, RBAC & Audit Log */}
      {tab === 'team' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!memberName.trim() || !memberEmail.trim()) return;
                await onCreateTeamMember({
                  name: memberName.trim(),
                  email: memberEmail.trim(),
                  role: memberRole,
                  approvalRequired: memberApproval,
                  status: 'invited',
                });
                setMemberName('');
                setMemberEmail('');
                setNotice('Added team member & role policy.');
              }}
              className="surface-card p-5 space-y-3"
            >
              <h2 className="text-sm font-semibold text-[#0F172A]">Invite Team Role</h2>
              <input
                type="text"
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
              />
              <input
                type="email"
                required
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                placeholder="teammate@email.com"
                className="w-full px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value as TeamRole)}
                  className="px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg bg-white"
                >
                  <option value="owner">Owner</option>
                  <option value="analyst">Data Analyst</option>
                  <option value="creative">Creative Designer</option>
                  <option value="sales">Sales / Outreach</option>
                  <option value="viewer">Viewer</option>
                </select>
                <label className="flex items-center gap-2 px-3 py-2 text-xs border border-[#E4E8F0] rounded-lg bg-[#F8FAFC]">
                  <input
                    type="checkbox"
                    checked={memberApproval}
                    onChange={(e) => setMemberApproval(e.target.checked)}
                  />
                  <span>Needs approval</span>
                </label>
              </div>
              <button
                type="submit"
                className="w-full px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer"
              >
                Add Member
              </button>
            </form>

            <section className="surface-card p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0F172A]">Workspace Roster</h2>
              {teamMembers.length === 0 ? (
                <p className="text-xs text-[#64748B]">No team roles configured yet.</p>
              ) : (
                <div className="divide-y divide-[#EEF2F7]">
                  {teamMembers.map((m) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A] truncate">{m.name}</p>
                        <p className="text-[#64748B] truncate">
                          {m.email} · {m.approvalRequired ? 'Approval gate ON' : 'Direct publish'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={m.role}
                          onChange={(e) =>
                            void onUpdateTeamMember(m.id, { role: e.target.value as TeamRole })
                          }
                          className="px-2 py-1 border border-[#E4E8F0] rounded-lg bg-white text-[11px]"
                        >
                          <option value="owner">Owner</option>
                          <option value="analyst">Analyst</option>
                          <option value="creative">Creative</option>
                          <option value="sales">Sales</option>
                          <option value="viewer">Viewer</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void onDeleteTeamMember(m.id)}
                          className="p-1 text-rose-600 cursor-pointer"
                          aria-label="Remove member"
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

          <section className="lg:col-span-7 surface-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#1D4ED8]" />
              <h2 className="text-sm font-semibold text-[#0F172A]">Immutable Activity Audit Log</h2>
            </div>
            {activityLogs.length === 0 ? (
              <p className="text-xs text-[#64748B] py-8 text-center">
                Commercial actions (saved BI reports, client projects, team changes, brand kit updates) log here automatically.
              </p>
            ) : (
              <div className="divide-y divide-[#EEF2F7] max-h-[520px] overflow-y-auto">
                {activityLogs.map((log) => (
                  <div key={log.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#0F172A]">{log.summary}</p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        {log.action} · {log.resourceType} {log.actorEmail ? `· ${log.actorEmail}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                      {formatShortDate(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
