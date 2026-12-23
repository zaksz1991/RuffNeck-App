import { apiFetch } from '../apiClient';
import { useEffect, useMemo, useState } from 'react';
import {
  Wand2,
  Copy,
  Check,
  Send,
  Save,
  ExternalLink,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import type {
  Campaign,
  EmailRecord,
  EmailTone,
  Lead,
  UserProfile,
} from '../types';
import {
  auditEmailDeliverability,
  buildMailtoHref,
  interpolateTemplate,
  statusTextColor,
} from '../utils';

interface EmailStudioViewProps {
  leads: Lead[];
  campaigns: Campaign[];
  profile: UserProfile | null;
  initialLeadId?: string;
  initialCampaignId?: string;
  initialDraft?: EmailRecord | null;
  onSaveEmail: (
    data: {
      id?: string;
      leadId: string;
      campaignId: string;
      stepNumber: number;
      toEmail: string;
      toName: string;
      company: string;
      subject: string;
      body: string;
      openingHook: string;
      tone: EmailTone;
      status: 'draft' | 'sent';
    },
  ) => Promise<string>;
}

export function EmailStudioView({
  leads,
  campaigns,
  profile,
  initialLeadId,
  initialCampaignId,
  initialDraft,
  onSaveEmail,
}: EmailStudioViewProps) {
  const [draftId, setDraftId] = useState<string | undefined>(initialDraft?.id);
  const [selectedLeadId, setSelectedLeadId] = useState(
    initialDraft?.leadId || initialLeadId || '',
  );
  const [selectedCampaignId, setSelectedCampaignId] = useState(
    initialDraft?.campaignId || initialCampaignId || campaigns[0]?.id || '',
  );
  const [stepNumber, setStepNumber] = useState<1 | 2 | 3>(
    (initialDraft?.stepNumber as 1 | 2 | 3) || 1,
  );
  const [tone, setTone] = useState<EmailTone>(initialDraft?.tone || 'direct');
  const [length, setLength] = useState<'short' | 'standard'>('short');
  const [customAngle, setCustomAngle] = useState('');

  // Editable recipient & message fields
  const [toName, setToName] = useState(initialDraft?.toName || '');
  const [toEmail, setToEmail] = useState(initialDraft?.toEmail || '');
  const [company, setCompany] = useState(initialDraft?.company || '');
  const [triggerNote, setTriggerNote] = useState('');
  const [subject, setSubject] = useState(initialDraft?.subject || '');
  const [altSubject, setAltSubject] = useState('');
  const [body, setBody] = useState(initialDraft?.body || '');
  const [openingHook, setOpeningHook] = useState(initialDraft?.openingHook || '');
  const [aiNotes, setAiNotes] = useState('');
  const [valuePropOverride, setValuePropOverride] = useState('');

  const [generating, setGenerating] = useState(false);
  const [rewriting, setRewriting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) || null,
    [leads, selectedLeadId],
  );
  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedCampaignId) || null,
    [campaigns, selectedCampaignId],
  );

  useEffect(() => {
    if (initialDraft) {
      setDraftId(initialDraft.id);
      setSelectedLeadId(initialDraft.leadId);
      setSelectedCampaignId(initialDraft.campaignId);
      setStepNumber((initialDraft.stepNumber as 1 | 2 | 3) || 1);
      setTone(initialDraft.tone);
      setToName(initialDraft.toName);
      setToEmail(initialDraft.toEmail);
      setCompany(initialDraft.company);
      setSubject(initialDraft.subject);
      setBody(initialDraft.body);
      setOpeningHook(initialDraft.openingHook);
      return;
    }
    if (initialLeadId) {
      setSelectedLeadId(initialLeadId);
      const lead = leads.find((l) => l.id === initialLeadId);
      if (lead) {
        setToName(lead.fullName);
        setToEmail(lead.email);
        setCompany(lead.company);
        setTriggerNote(lead.triggerNote);
        if (lead.campaignId) setSelectedCampaignId(lead.campaignId);
      }
    }
    if (initialCampaignId) {
      setSelectedCampaignId(initialCampaignId);
    }
  }, [initialDraft, initialLeadId, initialCampaignId, leads]);

  const handleSelectLead = (id: string) => {
    setSelectedLeadId(id);
    setDraftId(undefined);
    const lead = leads.find((l) => l.id === id);
    if (lead) {
      setToName(lead.fullName);
      setToEmail(lead.email);
      setCompany(lead.company);
      setTriggerNote(lead.triggerNote);
      if (lead.campaignId) setSelectedCampaignId(lead.campaignId);
    }
  };

  const loadTemplateIntoEditor = () => {
    if (!selectedCampaign) return;
    const rawSub =
      stepNumber === 1
        ? selectedCampaign.step1Subject
        : stepNumber === 2
          ? selectedCampaign.step2Subject
          : selectedCampaign.step3Subject;
    const rawBody =
      stepNumber === 1
        ? selectedCampaign.step1Body
        : stepNumber === 2
          ? selectedCampaign.step2Body
          : selectedCampaign.step3Body;
    const leadCtx = {
      fullName: toName || selectedLead?.fullName,
      firstName: selectedLead?.firstName,
      company: company || selectedLead?.company,
      role: selectedLead?.role,
      triggerNote: triggerNote || selectedLead?.triggerNote,
    };
    setSubject(interpolateTemplate(rawSub || '', leadCtx));
    setBody(interpolateTemplate(rawBody || '', leadCtx));
  };

  const handlePersonalize = async () => {
    const activeValueProp =
      valuePropOverride.trim() ||
      selectedCampaign?.valueProp ||
      profile?.valuePitch ||
      '';
    if (!toName.trim() || !company.trim()) {
      setError('Select a lead or enter a recipient name and company.');
      return;
    }
    if (!activeValueProp) {
      setError('Add a value proposition (or select a campaign) so AI knows what you offer.');
      return;
    }

    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const templateSubject = selectedCampaign
        ? stepNumber === 1
          ? selectedCampaign.step1Subject
          : stepNumber === 2
            ? selectedCampaign.step2Subject
            : selectedCampaign.step3Subject
        : '';
      const templateBody = selectedCampaign
        ? stepNumber === 1
          ? selectedCampaign.step1Body
          : stepNumber === 2
            ? selectedCampaign.step2Body
            : selectedCampaign.step3Body
        : '';

      const res = await apiFetch('/api/ai/personalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: profile?.senderName || '',
          senderCompany: profile?.companyName || '',
          senderRole: profile?.senderRole || '',
          bookingUrl: profile?.bookingUrl || '',
          signature: profile?.emailSignature || '',
          leadName: toName.trim(),
          leadRole: selectedLead?.role || '',
          leadCompany: company.trim(),
          leadIndustry: selectedLead?.industry || selectedCampaign?.targetIndustry || '',
          triggerNote: triggerNote.trim() || selectedLead?.triggerNote || '',
          researchSummary: selectedLead?.researchSummary || '',
          valueProp: activeValueProp,
          ctaGoal: selectedCampaign?.ctaGoal || 'Reply if open to a brief 15-minute intro call next week.',
          tone,
          length,
          stepNumber,
          templateSubject,
          templateBody,
          customAngle: customAngle.trim(),
        }),
      });
      const data = (await res.json()) as {
        subject?: string;
        altSubject?: string;
        openingHook?: string;
        body?: string;
        personalizationNotes?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'AI personalization failed.');
      setSubject(data.subject || '');
      setAltSubject(data.altSubject || '');
      setOpeningHook(data.openingHook || '');
      setBody(data.body || '');
      setAiNotes(data.personalizationNotes || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate email.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRewrite = async (mode: 'shorten' | 'sharpen' | 'casual' | 'executive') => {
    if (!body.trim()) return;
    setRewriting(mode);
    setError(null);
    try {
      const res = await apiFetch('/api/ai/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, subject, body }),
      });
      const data = (await res.json()) as { subject?: string; body?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Rewrite failed.');
      if (data.subject) setSubject(data.subject);
      if (data.body) setBody(data.body);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rewrite failed.');
    } finally {
      setRewriting(null);
    }
  };

  const handleSave = async (status: 'draft' | 'sent') => {
    if (!toName.trim() || !company.trim() || !subject.trim() || !body.trim()) {
      setError('Recipient, company, subject, and body are required to save.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const id = await onSaveEmail({
        id: initialDraft?.status === 'draft' ? draftId : status === 'draft' ? draftId : undefined,
        leadId: selectedLeadId,
        campaignId: selectedCampaignId,
        stepNumber,
        toEmail: toEmail.trim(),
        toName: toName.trim(),
        company: company.trim(),
        subject: subject.trim(),
        body: body.trim(),
        openingHook: openingHook.trim(),
        tone,
        status,
      });
      setDraftId(status === 'draft' ? id : undefined);
      setNotice(
        status === 'sent'
          ? 'Marked as sent and lead updated to Contacted.'
          : 'Draft saved to outbox.',
      );
      setTimeout(() => setNotice(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save email.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    const content = `Subject: ${subject}\n\n${body}`;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const audit = useMemo(() => auditEmailDeliverability(subject, body), [subject, body]);
  const effectiveOffer =
    valuePropOverride.trim() || selectedCampaign?.valueProp || profile?.valuePitch || '';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Email Studio</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Generate tailored plain-text cold emails anchored to each prospect&apos;s research and check deliverability before sending.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Control Pane */}
        <section className="xl:col-span-5 surface-card p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#475569]">Select saved lead</span>
              <select
                value={selectedLeadId}
                onChange={(e) => handleSelectLead(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
              >
                <option value="">Custom recipient</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.fullName} — {l.company}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Recipient name *</span>
              <input
                type="text"
                value={toName}
                onChange={(e) => setToName(e.target.value)}
                placeholder="Jane Doe"
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Company *</span>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Acme Logistics"
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#475569]">Recipient email</span>
              <input
                type="email"
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                placeholder="jane@acme.com"
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
              />
            </label>

            <label className="block sm:col-span-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#475569]">Campaign</span>
                {selectedCampaign && (
                  <button
                    type="button"
                    onClick={loadTemplateIntoEditor}
                    className="text-xs text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    Insert step template
                  </button>
                )}
              </div>
              <select
                value={selectedCampaignId}
                onChange={(e) => {
                  setSelectedCampaignId(e.target.value);
                  const found = campaigns.find((c) => c.id === e.target.value);
                  if (found) setTone(found.tone);
                }}
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
              >
                <option value="">No campaign selected</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Prospect trigger / context</span>
            <textarea
              rows={2}
              value={triggerNote}
              onChange={(e) => setTriggerNote(e.target.value)}
              placeholder="e.g. Launched EU payments hub last month, hiring 3 AEs..."
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>

          {!selectedCampaign && (
            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Your value proposition *</span>
              <textarea
                rows={2}
                value={valuePropOverride}
                onChange={(e) => setValuePropOverride(e.target.value)}
                placeholder="What problem do you solve and for whom?"
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
              />
            </label>
          )}

          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Sequence step</span>
              <select
                value={stepNumber}
                onChange={(e) => setStepNumber(Number(e.target.value) as 1 | 2 | 3)}
                className="mt-1 w-full px-2.5 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
              >
                <option value={1}>Step 1 · Intro</option>
                <option value={2}>Step 2 · Follow-up</option>
                <option value={3}>Step 3 · Final</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Tone</span>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as EmailTone)}
                className="mt-1 w-full px-2.5 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
              >
                <option value="direct">Direct</option>
                <option value="consultative">Consultative</option>
                <option value="warm">Warm</option>
                <option value="executive">Executive</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Length</span>
              <select
                value={length}
                onChange={(e) => setLength(e.target.value as 'short' | 'standard')}
                className="mt-1 w-full px-2.5 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
              >
                <option value="short">Short (&lt;85w)</option>
                <option value="standard">Standard (~120w)</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Custom angle (optional)</span>
            <input
              type="text"
              value={customAngle}
              onChange={(e) => setCustomAngle(e.target.value)}
              placeholder="e.g. Mention our zero-integration onboarding"
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>

          <button
            type="button"
            onClick={handlePersonalize}
            disabled={generating || !effectiveOffer && !selectedCampaign}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Personalizing email...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" aria-hidden="true" />
                <span>Personalize with AI</span>
              </>
            )}
          </button>

          {aiNotes && (
            <p className="text-xs text-[#475569] leading-relaxed border-t border-[#E4E8F0] pt-3">
              <span className="font-medium text-[#0F172A]">Personalization angle: </span>
              {aiNotes}
            </p>
          )}
        </section>

        {/* Right Composer & Deliverability Pane */}
        <section className="xl:col-span-7 surface-card flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E4E8F0] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs text-[#475569]">
              <span>
                <strong className="font-mono tabular-nums text-[#0F172A]">{audit.wordCount}</strong> words
              </span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${statusTextColor(audit.score)}`}>
                Deliverability: {audit.score}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {(['shorten', 'sharpen', 'casual', 'executive'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={!body.trim() || rewriting !== null}
                  onClick={() => handleRewrite(mode)}
                  className="px-2.5 py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F2F4F7] disabled:opacity-40 rounded transition-colors cursor-pointer capitalize"
                >
                  {rewriting === mode ? '...' : mode}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 px-3 py-2.5 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {notice && <p className="text-xs font-medium text-[#15803D]">{notice}</p>}

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="studio-subject" className="text-xs font-medium text-[#475569]">
                  Subject line
                </label>
                {altSubject && (
                  <button
                    type="button"
                    onClick={() => {
                      const prev = subject;
                      setSubject(altSubject);
                      setAltSubject(prev);
                    }}
                    className="text-xs text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    Try alternate: &ldquo;{altSubject}&rdquo;
                  </button>
                )}
              </div>
              <input
                id="studio-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Write a concise, understated subject line"
                className="mt-1.5 w-full px-3 py-2 text-sm font-medium text-[#0F172A] border border-[#E4E8F0] rounded-md focus:border-[#1D4ED8] outline-none"
              />
            </div>

            <div>
              <label htmlFor="studio-body" className="text-xs font-medium text-[#475569]">
                Email body
              </label>
              <textarea
                id="studio-body"
                rows={12}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Click Personalize with AI on the left, insert a campaign template, or compose directly..."
                className="mt-1.5 w-full px-3.5 py-3 text-sm text-[#0F172A] border border-[#E4E8F0] rounded-md leading-relaxed focus:border-[#1D4ED8] outline-none resize-y"
              />
            </div>

            {audit.warnings.length > 0 && (
              <div className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-md px-3.5 py-2.5 space-y-1">
                {audit.warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-[#E4E8F0] bg-[#FAFBFC] rounded-b-lg flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!body.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] disabled:opacity-40 rounded-md cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              {toEmail && body.trim() && (
                <a
                  href={buildMailtoHref(toEmail, subject, body)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded-md"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open in Mail</span>
                </a>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSave('draft')}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] disabled:opacity-40 rounded-md cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save draft</span>
              </button>
              <button
                type="button"
                onClick={() => handleSave('sent')}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary-modern font-semibold disabled:opacity-40 rounded-xl cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Mark as sent'}</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
