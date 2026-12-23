import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  X,
  AlertCircle,
} from 'lucide-react';
import { apiFetch } from '../apiClient';
import { RUFFNECK_BRAND } from '../brand';

interface IntegrationStatusResponse {
  gemini: boolean;
  resendEmail: boolean;
  whatsappCloud: boolean;
  paystack: boolean;
  vtpass: boolean;
  ga4: boolean;
  persistentEncryption: boolean;
}

export interface CustomerDispatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTitle: string;
  defaultBody: string;
  defaultAmountNgn?: number;
  customerEmail?: string;
  customerPhone?: string;
  customerName?: string;
  hintNote?: string;
}

export function normalizeNigerianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('234') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `234${digits.slice(1)}`;
  return digits;
}

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function CustomerDispatchModal({
  isOpen,
  onClose,
  defaultTitle,
  defaultBody,
  defaultAmountNgn = 15000,
  customerEmail = '',
  customerPhone = '',
  customerName = '',
  hintNote,
}: CustomerDispatchModalProps) {
  const [status, setStatus] = useState<IntegrationStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const [recipientName, setRecipientName] = useState(customerName);
  const [toEmail, setToEmail] = useState(customerEmail);
  const [toPhone, setToPhone] = useState(customerPhone);
  const [subject, setSubject] = useState(defaultTitle);
  const [body, setBody] = useState(defaultBody);

  // Payment link state
  const [amountNgn, setAmountNgn] = useState<string>(String(defaultAmountNgn || 15000));
  const [paymentLabel, setPaymentLabel] = useState(defaultTitle.slice(0, 80));
  const [creatingLink, setCreatingLink] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [paymentRef, setPaymentRef] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Email send state
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailResult, setEmailResult] = useState<{ ok: boolean; msg: string; fallback?: boolean } | null>(null);

  // WhatsApp send state
  const [sendingWa, setSendingWa] = useState(false);
  const [waResult, setWaResult] = useState<{ ok: boolean; msg: string; fallback?: boolean } | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setRecipientName(customerName);
    setToEmail(customerEmail);
    setToPhone(customerPhone);
    setSubject(defaultTitle);
    setBody(defaultBody);
    setAmountNgn(String(defaultAmountNgn || 15000));
    setPaymentLabel(defaultTitle.slice(0, 80));
    setPaymentUrl(null);
    setPaymentRef(null);
    setPaymentError(null);
    setEmailResult(null);
    setWaResult(null);

    let cancelled = false;
    setLoadingStatus(true);
    apiFetch('/api/integrations/status')
      .then((r) => r.json())
      .then((data: IntegrationStatusResponse) => {
        if (!cancelled) setStatus(data);
      })
      .catch(() => {
        if (!cancelled) setStatus(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingStatus(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, defaultTitle, defaultBody, defaultAmountNgn, customerEmail, customerPhone, customerName]);

  const normalizedPhone = useMemo(() => normalizeNigerianPhone(toPhone), [toPhone]);

  const waHref = useMemo(() => {
    const trimmed = body.slice(0, 1800);
    const header = recipientName.trim() ? `Hello ${recipientName.trim()},\n\n` : '';
    const msg = `${header}${subject}\n\n${trimmed}`;
    const base = normalizedPhone
      ? `https://wa.me/${normalizedPhone}`
      : RUFFNECK_BRAND.whatsappUrl;
    return `${base}?text=${encodeURIComponent(msg)}`;
  }, [body, normalizedPhone, recipientName, subject]);

  const mailtoHref = useMemo(() => {
    const safeTo = encodeURIComponent(toEmail.trim());
    const safeSubject = encodeURIComponent(subject.trim());
    const header = recipientName.trim() ? `Hello ${recipientName.trim()},\n\n` : '';
    const safeBody = encodeURIComponent(`${header}${body.slice(0, 1600)}`);
    return `mailto:${safeTo}?subject=${safeSubject}&body=${safeBody}`;
  }, [body, recipientName, subject, toEmail]);

  if (!isOpen) return null;

  const handleGeneratePaymentLink = async () => {
    setPaymentError(null);
    const parsedAmount = Number(amountNgn);
    if (!toEmail.trim() || !toEmail.includes('@')) {
      setPaymentError('Enter the customer email address above first (Paystack requires an email for receipts).');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < 100) {
      setPaymentError('Enter an amount of at least ₦100.');
      return;
    }
    setCreatingLink(true);
    try {
      const resp = await apiFetch('/api/integrations/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: toEmail.trim(),
          amountNgn: Math.round(parsedAmount),
          referenceLabel: paymentLabel.trim() || subject.slice(0, 80) || 'RuffNeck Service',
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        configured?: boolean;
        authorizationUrl?: string;
        reference?: string;
        error?: string;
      };
      if (!resp.ok || !json.authorizationUrl || !isSafeHttpsUrl(json.authorizationUrl)) {
        throw new Error(
          json.error ||
            'Paystack is not configured yet. Add PAYSTACK_SECRET_KEY in Settings → Secrets to generate automatic checkout links.',
        );
      }
      setPaymentUrl(json.authorizationUrl);
      setPaymentRef(json.reference || null);
      const formatted = `₦${Math.round(parsedAmount).toLocaleString('en-NG')}`;
      const payBlock = `\n\n--- PAYMENT LINK (${formatted}) ---\nPay securely via Card, Bank Transfer, or USSD:\n${json.authorizationUrl}\nReference: ${json.reference || 'PAYSTACK'}`;
      setBody((prev) => (prev.includes(json.authorizationUrl!) ? prev : `${prev.trim()}${payBlock}`));
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Unable to create Paystack link.');
    } finally {
      setCreatingLink(false);
    }
  };

  const handleCopyPaymentUrl = async () => {
    if (!paymentUrl) return;
    try {
      await navigator.clipboard.writeText(paymentUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setPaymentError('Could not copy automatically — please highlight and copy the link.');
    }
  };

  const handleSendEmail = async () => {
    setEmailResult(null);
    if (!toEmail.trim() || !toEmail.includes('@')) {
      setEmailResult({ ok: false, msg: 'Enter a valid customer email address first.' });
      return;
    }
    if (!subject.trim() || !body.trim()) {
      setEmailResult({ ok: false, msg: 'Subject and message cannot be empty.' });
      return;
    }
    setSendingEmail(true);
    try {
      const greeting = recipientName.trim() ? `Hello ${recipientName.trim()},\n\n` : '';
      const footer = `\n\n—\n${RUFFNECK_BRAND.brandName} · ${RUFFNECK_BRAND.registration}\nWhatsApp: ${RUFFNECK_BRAND.whatsappDisplay} · ${RUFFNECK_BRAND.websiteDisplay}`;
      const resp = await apiFetch('/api/integrations/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toEmail.trim(),
          subject: subject.trim(),
          body: `${greeting}${body.slice(0, 9400)}${footer}`,
          replyTo: RUFFNECK_BRAND.email,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        id?: string;
        configured?: boolean;
        error?: string;
      };
      if (resp.status === 503 || json.configured === false) {
        setEmailResult({
          ok: false,
          fallback: true,
          msg:
            json.error ||
            'Automatic email sending is waiting for RESEND_API_KEY & RESEND_FROM_EMAIL in Settings → Secrets. Use "Open in Email App" below right now.',
        });
        return;
      }
      if (!resp.ok || !json.ok) {
        throw new Error(json.error || 'Email delivery failed.');
      }
      setEmailResult({
        ok: true,
        msg: `Delivered to ${toEmail.trim()}${json.id ? ` (ID: ${json.id.slice(0, 12)})` : ''}.`,
      });
    } catch (err) {
      setEmailResult({
        ok: false,
        fallback: true,
        msg: err instanceof Error ? err.message : 'Unable to send email automatically.',
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSendWhatsApp = async () => {
    setWaResult(null);
    if (!normalizedPhone || normalizedPhone.length < 10) {
      setWaResult({ ok: false, msg: 'Enter a valid WhatsApp phone number (e.g. 0803 123 4567).' });
      return;
    }
    if (!body.trim()) {
      setWaResult({ ok: false, msg: 'Message cannot be empty.' });
      return;
    }
    setSendingWa(true);
    try {
      const greeting = recipientName.trim() ? `Hello ${recipientName.trim()},\n\n` : '';
      const messageText = `${greeting}${subject.trim()}\n\n${body.slice(0, 3500)}`;
      const resp = await apiFetch('/api/integrations/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toPhone: `+${normalizedPhone}`,
          message: messageText,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        id?: string;
        configured?: boolean;
        error?: string;
      };
      if (resp.status === 503 || json.configured === false) {
        setWaResult({
          ok: false,
          fallback: true,
          msg:
            json.error ||
            'Automatic WhatsApp Cloud sending is waiting for WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID in Settings → Secrets. Use "Open in WhatsApp" below right now.',
        });
        return;
      }
      if (!resp.ok || !json.ok) {
        throw new Error(json.error || 'WhatsApp delivery failed.');
      }
      setWaResult({
        ok: true,
        msg: `Sent to WhatsApp +${normalizedPhone}${json.id ? ` (Ref: ${json.id.slice(0, 10)})` : ''}.`,
      });
    } catch (err) {
      setWaResult({
        ok: false,
        fallback: true,
        msg: err instanceof Error ? err.message : 'Unable to send via WhatsApp Cloud API.',
      });
    } finally {
      setSendingWa(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Send to Customer Email or WhatsApp"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-[#E4E8F0] overflow-hidden my-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B1220] via-[#0F2447] to-[#0B4F71] px-6 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <Send className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">Send to Customer Inbox</h2>
              <p className="text-[11px] text-slate-300 truncate">
                Deliver via Email or WhatsApp + attach a Paystack NGN checkout link
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close delivery modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Live readiness strip */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] bg-[#F8FAFC] border border-[#E4E8F0] rounded-xl px-3 py-2">
            <span className="inline-flex items-center gap-1 text-[#475569] font-semibold mr-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Channel status:
            </span>
            {loadingStatus ? (
              <span className="text-[#64748B]">Checking live routes...</span>
            ) : (
              <>
                <span
                  className={`px-2 py-0.5 rounded font-semibold ${
                    status?.resendEmail
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  Email API: {status?.resendEmail ? 'Live' : 'App fallback ready'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-semibold ${
                    status?.whatsappCloud
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  WhatsApp API: {status?.whatsappCloud ? 'Live' : 'wa.me ready'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-semibold ${
                    status?.paystack
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  Paystack Bank Settlement: {status?.paystack ? 'Live' : 'Setup needed'}
                </span>
              </>
            )}
          </div>

          {hintNote && (
            <p className="text-xs text-[#334155] bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-3.5 py-2.5 leading-relaxed">
              {hintNote}
            </p>
          )}

          {/* Recipient Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Customer Name
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. Amina Bello"
                className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Customer Email
              </label>
              <input
                type="email"
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                placeholder="customer@gmail.com"
                className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Customer WhatsApp
              </label>
              <input
                type="tel"
                value={toPhone}
                onChange={(e) => setToPhone(e.target.value)}
                placeholder="0803 123 4567"
                className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25"
              />
            </div>
          </div>

          {/* Optional Paystack Checkout Link Box */}
          <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
                <CreditCard className="w-4 h-4 text-[#059669]" />
                <span>Optional: Add Paystack Payment Link (Settles to Your Local Bank)</span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold text-[#475569] mb-1">
                  Amount (₦ NGN)
                </label>
                <input
                  type="number"
                  min={100}
                  value={amountNgn}
                  onChange={(e) => setAmountNgn(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-lg bg-white"
                />
              </div>
              <div className="sm:col-span-2 flex items-end gap-2">
                <div className="flex-1 min-w-0">
                  <label className="block text-[10px] font-semibold text-[#475569] mb-1">
                    Payment Description
                  </label>
                  <input
                    type="text"
                    value={paymentLabel}
                    onChange={(e) => setPaymentLabel(e.target.value)}
                    placeholder="ATS CV + LinkedIn Upgrade"
                    className="w-full px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-lg bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleGeneratePaymentLink()}
                  disabled={creatingLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  {creatingLink ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CreditCard className="w-3.5 h-3.5" />
                  )}
                  <span>Add Link</span>
                </button>
              </div>
            </div>
            {paymentError && (
              <p className="text-[11px] text-[#92400E] bg-[#FEF3C7] border border-[#FDE68A] rounded-lg px-3 py-2 flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{paymentError}</span>
              </p>
            )}
            {paymentUrl && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-3 py-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#065F46]">
                    Checkout link created &amp; appended to message!
                  </div>
                  <div className="text-[10px] font-mono text-[#047857] truncate max-w-[360px]">
                    {paymentUrl} {paymentRef ? `· ${paymentRef}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyPaymentUrl()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#A7F3D0] text-[11px] font-semibold text-[#065F46] cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                  </button>
                  <a
                    href={paymentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#059669] text-white text-[11px] font-semibold"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open</span>
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Subject & Message */}
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Subject / Title
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-[#334155]">
                  Message / Deliverable Content
                </label>
                <span className="text-[10px] text-[#64748B] tabular-nums">
                  {body.length.toLocaleString()} chars
                </span>
              </div>
              <textarea
                rows={7}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-[#CBD5E1] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 leading-relaxed"
              />
            </div>
          </div>

          {/* Delivery Status Alerts */}
          {emailResult && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs border flex items-start gap-2 ${
                emailResult.ok
                  ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                  : 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
              }`}
            >
              {emailResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1.5">
                <p>{emailResult.msg}</p>
                {emailResult.fallback && (
                  <a
                    href={mailtoHref}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1220] text-white text-[11px] font-semibold"
                  >
                    <Mail className="w-3 h-3" />
                    <span>Open in Email App Now</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {waResult && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs border flex items-start gap-2 ${
                waResult.ok
                  ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                  : 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
              }`}
            >
              {waResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1.5">
                <p>{waResult.msg}</p>
                {waResult.fallback && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#16A34A] text-white text-[11px] font-semibold"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>Open in WhatsApp Now</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E4E8F0]">
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void handleSendEmail()}
                disabled={sendingEmail}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {sendingEmail ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mail className="w-4 h-4" />
                )}
                <span>Send to Email Inbox</span>
              </button>
              <a
                href={mailtoHref}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#334155] text-[11px] font-semibold"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Or Open in Email App</span>
              </a>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void handleSendWhatsApp()}
                disabled={sendingWa}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {sendingWa ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MessageCircle className="w-4 h-4" />
                )}
                <span>Send to WhatsApp Inbox</span>
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#334155] text-[11px] font-semibold"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Or Open WhatsApp Chat</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
