import { useEffect, useMemo, useState } from 'react';
import { Download, Trash2, X, Mail } from 'lucide-react';
import { RUFFNECK_BRAND } from '../brand';
import type { EmailRecord, EmailStatus, UserProfile } from '../types';
import {
  capitalize,
  exportEmailsCsv,
  formatDateTime,
  statusTextColor,
} from '../utils';

interface OutboxViewProps {
  emails: EmailRecord[];
  onEditDraft: (email: EmailRecord) => void;
  onUpdateEmailStatus: (
    email: EmailRecord,
    status: 'replied' | 'bounced',
    replyNotes: string,
  ) => Promise<void>;
  onDeleteEmail: (id: string) => Promise<void>;
}

export function OutboxView({
  emails,
  onEditDraft,
  onUpdateEmailStatus,
  onDeleteEmail,
}: OutboxViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | EmailStatus>('all');
  const [selected, setSelected] = useState<EmailRecord | null>(null);
  const [replyNotes, setReplyNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(
    () =>
      emails
        .filter((e) => (statusFilter === 'all' ? true : e.status === statusFilter))
        .sort((a, b) => (b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0)),
    [emails, statusFilter],
  );

  const openItem = (em: EmailRecord) => {
    if (em.status === 'draft') {
      onEditDraft(em);
      return;
    }
    setSelected(em);
    setReplyNotes(em.replyNotes || '');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Outbox &amp; Replies</h1>
          <p className="mt-1 text-sm text-[#475569]">
            Review saved drafts, log prospect replies, and export your outbound history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportEmailsCsv(filtered)}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] disabled:opacity-40 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="inline-flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-md">
        {(['all', 'draft', 'sent', 'replied', 'bounced'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
              statusFilter === st
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {capitalize(st)}
          </button>
        ))}
      </div>

      <div className="surface-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Mail className="w-6 h-6 text-[#94A3B8] mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm font-medium text-[#0F172A]">No emails in this view</p>
            <p className="mt-1 text-sm text-[#475569]">
              Draft and send personalized outreach from Email Studio.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E8F0] text-xs font-medium text-[#64748B] bg-[#FAFBFC]">
                  <th className="py-2.5 px-5">Recipient</th>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3">Step</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-5 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7] text-sm">
                {filtered.map((em) => (
                  <tr
                    key={em.id}
                    onClick={() => openItem(em)}
                    className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-5">
                      <p className="font-medium text-[#0F172A] whitespace-nowrap">{em.toName}</p>
                      <p className="text-xs text-[#64748B]">{em.company}</p>
                    </td>
                    <td className="py-3 px-3 text-[#475569] truncate max-w-[280px]">{em.subject}</td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums text-[#475569]">
                      Step {em.stepNumber}
                    </td>
                    <td className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${statusTextColor(em.status)}`}>
                      {capitalize(em.status)}
                    </td>
                    <td className="py-3 px-5 text-right text-xs font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                      {formatDateTime(em.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sent / Replied Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
          <div className="surface-card max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">{selected.subject}</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  To {selected.toName} ({selected.company}) ·{' '}
                  <span className={statusTextColor(selected.status)}>
                    {capitalize(selected.status)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#F8FAFC] border border-[#E4E8F0] rounded-md p-4 text-sm text-[#0F172A] whitespace-pre-wrap leading-relaxed">
              {selected.body}
            </div>

            {selected.status !== 'bounced' && (
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Reply notes / outcome</span>
                <textarea
                  rows={3}
                  value={replyNotes}
                  onChange={(e) => setReplyNotes(e.target.value)}
                  placeholder="Log prospect response, next step, or meeting date..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
            )}

            <div className="pt-3 border-t border-[#E4E8F0] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={async () => {
                  await onDeleteEmail(selected.id);
                  setSelected(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Delete record</span>
              </button>

              <div className="flex items-center gap-2">
                {selected.status === 'sent' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await onUpdateEmailStatus(selected, 'bounced', replyNotes);
                        setSelected(null);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="px-3 py-2 text-xs font-medium text-[#B91C1C] border border-[#FECACA] bg-[#FEF2F2] rounded-md cursor-pointer"
                  >
                    Mark bounced
                  </button>
                )}
                {(selected.status === 'sent' || selected.status === 'replied') && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await onUpdateEmailStatus(selected, 'replied', replyNotes);
                        setSelected(null);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#15803D] hover:bg-[#166534] rounded-md cursor-pointer"
                  >
                    {selected.status === 'replied' ? 'Save reply notes' : 'Mark as replied'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface SettingsViewProps {
  profile: UserProfile | null;
  userEmail: string;
  onSaveProfile: (data: Omit<UserProfile, 'ownerId' | 'updatedAt'>) => Promise<void>;
}

export function SettingsView({ profile, userEmail, onSaveProfile }: SettingsViewProps) {
  const [senderName, setSenderName] = useState(profile?.senderName || RUFFNECK_BRAND.founderName);
  const [companyName, setCompanyName] = useState(profile?.companyName || RUFFNECK_BRAND.brandName);
  const [senderRole, setSenderRole] = useState(profile?.senderRole || RUFFNECK_BRAND.founderRole);
  const [websiteUrl, setWebsiteUrl] = useState(
    profile?.websiteUrl || RUFFNECK_BRAND.websiteUrl,
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    profile?.whatsappNumber || RUFFNECK_BRAND.whatsappDisplay,
  );
  const [bookingUrl, setBookingUrl] = useState(profile?.bookingUrl || '');
  const [valuePitch, setValuePitch] = useState(
    profile?.valuePitch || RUFFNECK_BRAND.defaultPitch,
  );
  const [emailSignature, setEmailSignature] = useState(
    profile?.emailSignature ||
      `Best,\n${RUFFNECK_BRAND.founderName}\n${RUFFNECK_BRAND.brandName} · ${RUFFNECK_BRAND.websiteDisplay}`,
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setSenderName(profile.senderName || RUFFNECK_BRAND.founderName);
    setCompanyName(profile.companyName || RUFFNECK_BRAND.brandName);
    setSenderRole(profile.senderRole || RUFFNECK_BRAND.founderRole);
    setWebsiteUrl(profile.websiteUrl || RUFFNECK_BRAND.websiteUrl);
    setWhatsappNumber(profile.whatsappNumber || RUFFNECK_BRAND.whatsappDisplay);
    setBookingUrl(profile.bookingUrl || '');
    if (profile.valuePitch) setValuePitch(profile.valuePitch);
    if (profile.emailSignature) setEmailSignature(profile.emailSignature);
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveProfile({
        senderName: senderName.trim(),
        companyName: companyName.trim(),
        senderRole: senderRole.trim(),
        bookingUrl: bookingUrl.trim(),
        valuePitch: valuePitch.trim(),
        emailSignature: emailSignature.trim(),
        websiteUrl: websiteUrl.trim(),
        whatsappNumber: whatsappNumber.trim(),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Sender &amp; Brand Profile</h1>
        <p className="mt-1 text-sm text-[#475569]">
          These brand details automatically power Customer Finder replies, cold emails, social media flyers, and eBook exports. Signed in as{' '}
          <span className="font-mono text-xs text-[#0F172A]">{userEmail}</span>.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="surface-card p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Sender name *</span>
            <input
              type="text"
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Company / brand name *</span>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Your role</span>
            <input
              type="text"
              value={senderRole}
              onChange={(e) => setSenderRole(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">WhatsApp / Phone</span>
            <input
              type="text"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="+234 803 380 7856"
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md font-mono"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Website URL</span>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://ruffneck-entertainment.vercel.app"
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Booking URL (optional)</span>
            <input
              type="url"
              value={bookingUrl}
              onChange={(e) => setBookingUrl(e.target.value)}
              placeholder="https://cal.com/your-name"
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Default value pitch</span>
          <textarea
            rows={3}
            value={valuePitch}
            onChange={(e) => setValuePitch(e.target.value)}
            className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Plain-text signature</span>
          <textarea
            rows={3}
            value={emailSignature}
            onChange={(e) => setEmailSignature(e.target.value)}
            className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
          />
        </label>

        <div className="pt-3 border-t border-[#E4E8F0] flex items-center justify-between">
          {savedNotice ? (
            <span className="text-xs font-medium text-[#15803D]">Brand profile saved.</span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
