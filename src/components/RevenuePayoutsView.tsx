import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  Landmark,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../apiClient';
import { RUFFNECK_BRAND } from '../brand';
import type {
  AirtimeToCashOrder,
  DataOrder,
  EssentialOrder,
  ProDocument,
  ServiceRequest,
  WorkspaceTab,
} from '../types';
import { normalizeNigerianPhone } from './CustomerDispatchModal';

interface IntegrationStatus {
  gemini: boolean;
  resendEmail: boolean;
  whatsappCloud: boolean;
  paystack: boolean;
  vtpass: boolean;
  ga4: boolean;
  persistentEncryption: boolean;
  oauth?: {
    youtube?: boolean;
    linkedin?: boolean;
    x?: boolean;
    meta?: boolean;
  };
}

interface RevenuePayoutsViewProps {
  airtimeOrders: AirtimeToCashOrder[];
  dataOrders: DataOrder[];
  essentialOrders: EssentialOrder[];
  serviceRequests: ServiceRequest[];
  proDocuments: ProDocument[];
  onNavigate: (tab: WorkspaceTab) => void;
}

const SERVICE_PRESETS = [
  {
    id: 'ats_cv',
    label: 'ATS CV + Cover Letter Package',
    amountNgn: 15000,
    template:
      'Thank you for ordering the RuffNeck Entertainment ATS CV & Cover Letter Package. Your tailored Word (.docx) and A4 PDF documents will be delivered directly to your inbox.',
  },
  {
    id: 'linkedin_az',
    label: 'LinkedIn A–Z Optimization',
    amountNgn: 20000,
    template:
      'Thank you for ordering the LinkedIn A–Z Optimization Service. Includes headline, About story, Experience rewrite, Featured cards, skills matrix, and recruiter outreach templates.',
  },
  {
    id: 'business_plan',
    label: 'Investor / Bank Business Plan (PDF)',
    amountNgn: 45000,
    template:
      'Thank you for ordering a Commercial-Grade Business Plan (12 sections + 3-year financial projections table, PDF & editable Word export).',
  },
  {
    id: 'data_bundle',
    label: 'MTN / Airtel / Glo Data Order',
    amountNgn: 2500,
    template:
      'Your RuffNeck Telecom data bundle request is ready. Confirm payment below for instant delivery to your line.',
  },
  {
    id: 'design_branding',
    label: 'Brand & Graphic Design Flyer Pack',
    amountNgn: 25000,
    template:
      'Thank you for booking RuffNeck Brand & Graphic Design. Includes commercial flyers, social banners, and print-ready files.',
  },
  {
    id: 'web_ai_consulting',
    label: 'Website / AI Automation Setup',
    amountNgn: 120000,
    template:
      'Thank you for partnering with RuffNeck Entertainment for Website / AI Automation & IT Support. Below is your project milestone invoice.',
  },
  {
    id: 'ebook_digital',
    label: 'Digital eBook / Training Guide',
    amountNgn: 5000,
    template:
      'Thank you for purchasing a RuffNeck Entertainment digital guide. Complete payment below and your PDF download link will be sent straight to your inbox.',
  },
];

function isSafeHttpsUrl(raw: string): boolean {
  try {
    return new URL(raw).protocol === 'https:';
  } catch {
    return false;
  }
}

export function RevenuePayoutsView({
  airtimeOrders,
  dataOrders,
  essentialOrders,
  serviceRequests,
  proDocuments,
  onNavigate,
}: RevenuePayoutsViewProps) {
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Direct Customer Sender state
  const [presetId, setPresetId] = useState(SERVICE_PRESETS[0].id);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [amountNgn, setAmountNgn] = useState(String(SERVICE_PRESETS[0].amountNgn));
  const [subject, setSubject] = useState(SERVICE_PRESETS[0].label);
  const [message, setMessage] = useState(SERVICE_PRESETS[0].template);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [paymentRef, setPaymentRef] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'paystack' | 'email' | 'whatsapp' | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'warn';
    text: string;
    mailto?: boolean;
    wa?: boolean;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingStatus(true);
    apiFetch('/api/integrations/status')
      .then((r) => r.json())
      .then((data: IntegrationStatus) => {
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
  }, []);

  const stats = useMemo(() => {
    const airtimeFeesEarned = airtimeOrders.reduce((s, o) => s + (o.feeAmountNgn || 0), 0);
    const airtimeVolume = airtimeOrders.reduce((s, o) => s + (o.amountNgn || 0), 0);
    const dataTotal = dataOrders.reduce((s, o) => s + (o.priceNgn || 0), 0);
    const essentialsTotal = essentialOrders.reduce((s, o) => s + (o.totalNgn || 0), 0);
    const activeServiceReqs = serviceRequests.filter((r) => r.status !== 'cancelled').length;
    return {
      airtimeFeesEarned,
      airtimeVolume,
      dataTotal,
      essentialsTotal,
      activeServiceReqs,
      docsCount: proDocuments.length,
    };
  }, [airtimeOrders, dataOrders, essentialOrders, serviceRequests, proDocuments]);

  const applyPreset = (id: string) => {
    setPresetId(id);
    const p = SERVICE_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setSubject(p.label);
    setAmountNgn(String(p.amountNgn));
    setMessage(p.template);
    setPaymentUrl(null);
    setPaymentRef(null);
    setFeedback(null);
  };

  const normalizedPhone = normalizeNigerianPhone(customerPhone);
  const mailtoHref = `mailto:${encodeURIComponent(customerEmail.trim())}?subject=${encodeURIComponent(
    subject.trim(),
  )}&body=${encodeURIComponent(
    `${customerName.trim() ? `Hello ${customerName.trim()},\n\n` : ''}${message.slice(0, 1600)}`,
  )}`;
  const waHref = `${
    normalizedPhone ? `https://wa.me/${normalizedPhone}` : RUFFNECK_BRAND.whatsappUrl
  }?text=${encodeURIComponent(
    `${customerName.trim() ? `Hello ${customerName.trim()},\n\n` : ''}${subject.trim()}\n\n${message.slice(0, 1600)}`,
  )}`;

  const handleGeneratePaystack = async () => {
    setFeedback(null);
    const amt = Number(amountNgn);
    if (!customerEmail.trim() || !customerEmail.includes('@')) {
      setFeedback({ kind: 'warn', text: 'Enter the customer email first (required by Paystack).' });
      return;
    }
    if (!Number.isFinite(amt) || amt < 100) {
      setFeedback({ kind: 'warn', text: 'Enter an amount of at least ₦100.' });
      return;
    }
    setBusyAction('paystack');
    try {
      const resp = await apiFetch('/api/integrations/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: customerEmail.trim(),
          amountNgn: Math.round(amt),
          referenceLabel: subject.trim().slice(0, 100) || 'RuffNeck Service',
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        authorizationUrl?: string;
        reference?: string;
        error?: string;
      };
      if (!resp.ok || !json.authorizationUrl || !isSafeHttpsUrl(json.authorizationUrl)) {
        throw new Error(
          json.error ||
            'Paystack is not active yet. Add PAYSTACK_SECRET_KEY in Settings → Secrets to issue live checkout links that settle to your bank account.',
        );
      }
      setPaymentUrl(json.authorizationUrl);
      setPaymentRef(json.reference || null);
      const formatted = `₦${Math.round(amt).toLocaleString('en-NG')}`;
      setMessage((prev) =>
        prev.includes(json.authorizationUrl!)
          ? prev
          : `${prev.trim()}\n\nPay securely (${formatted} via Card / Bank Transfer / USSD):\n${json.authorizationUrl}\nRef: ${json.reference || 'PAYSTACK'}`,
      );
      setFeedback({
        kind: 'ok',
        text: `Live Paystack link (${formatted}) created and added to your message! Payments settle automatically to your linked Nigerian bank account.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'Could not create Paystack checkout link.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendEmail = async () => {
    setFeedback(null);
    if (!customerEmail.trim() || !customerEmail.includes('@')) {
      setFeedback({ kind: 'warn', text: 'Enter a valid customer email address.' });
      return;
    }
    setBusyAction('email');
    try {
      const greeting = customerName.trim() ? `Hello ${customerName.trim()},\n\n` : '';
      const footer = `\n\n—\n${RUFFNECK_BRAND.brandName} · ${RUFFNECK_BRAND.registration}\nWhatsApp: ${RUFFNECK_BRAND.whatsappDisplay} · ${RUFFNECK_BRAND.websiteDisplay}`;
      const resp = await apiFetch('/api/integrations/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: customerEmail.trim(),
          subject: subject.trim() || 'RuffNeck Entertainment Update',
          body: `${greeting}${message.slice(0, 9200)}${footer}`,
          replyTo: RUFFNECK_BRAND.email,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        configured?: boolean;
        error?: string;
      };
      if (resp.status === 503 || json.configured === false) {
        setFeedback({
          kind: 'warn',
          mailto: true,
          text:
            json.error ||
            'Automatic Email API needs RESEND_API_KEY & RESEND_FROM_EMAIL in Settings → Secrets. Click "Open in Email App" below to send immediately.',
        });
        return;
      }
      if (!resp.ok || !json.ok) throw new Error(json.error || 'Email send failed.');
      setFeedback({ kind: 'ok', text: `Sent directly to ${customerEmail.trim()} inbox!` });
    } catch (err) {
      setFeedback({
        kind: 'warn',
        mailto: true,
        text: err instanceof Error ? err.message : 'Unable to send email right now.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendWhatsApp = async () => {
    setFeedback(null);
    if (!normalizedPhone || normalizedPhone.length < 10) {
      setFeedback({ kind: 'warn', text: 'Enter a valid WhatsApp phone number (e.g. 0803 123 4567).' });
      return;
    }
    setBusyAction('whatsapp');
    try {
      const greeting = customerName.trim() ? `Hello ${customerName.trim()},\n\n` : '';
      const resp = await apiFetch('/api/integrations/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toPhone: `+${normalizedPhone}`,
          message: `${greeting}${subject.trim()}\n\n${message.slice(0, 3500)}`,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        configured?: boolean;
        error?: string;
      };
      if (resp.status === 503 || json.configured === false) {
        setFeedback({
          kind: 'warn',
          wa: true,
          text:
            json.error ||
            'Automatic WhatsApp Cloud needs WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID in Settings → Secrets. Click "Open WhatsApp Chat" below to deliver immediately.',
        });
        return;
      }
      if (!resp.ok || !json.ok) throw new Error(json.error || 'WhatsApp send failed.');
      setFeedback({ kind: 'ok', text: `Delivered directly to WhatsApp +${normalizedPhone}!` });
    } catch (err) {
      setFeedback({
        kind: 'warn',
        wa: true,
        text: err instanceof Error ? err.message : 'Unable to send via WhatsApp Cloud.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const revenueStreams: Array<{
    title: string;
    tab: WorkspaceTab;
    howYouEarn: string;
    typicalFee: string;
    liveMetric: string;
    settlementPath: string;
    icon: typeof Wallet;
    accent: string;
  }> = [
    {
      title: 'Recharge Card → Cash',
      tab: 'telecom',
      howYouEarn: 'Automatic % cut based on exchange amount tier',
      typicalFee: '12% – 22% spread per exchange',
      liveMetric: `${airtimeOrders.length} orders · ₦${stats.airtimeFeesEarned.toLocaleString('en-NG')} est. margin`,
      settlementPath: 'You receive card/airtime value, sell wholesale, pay customer net balance',
      icon: Smartphone,
      accent: 'text-[#1D4ED8] bg-[#EFF6FF]',
    },
    {
      title: 'MTN / Airtel / Glo Data & VTU',
      tab: 'telecom',
      howYouEarn: 'Retail price minus wholesale VTpass / SME data cost',
      typicalFee: '₦30 – ₦500 profit per bundle',
      liveMetric: `${dataOrders.length} orders · ₦${stats.dataTotal.toLocaleString('en-NG')} volume`,
      settlementPath: 'Paystack checkout settles straight to your Nigerian bank (T+1)',
      icon: Zap,
      accent: 'text-[#059669] bg-[#ECFDF5]',
    },
    {
      title: '12 Nigerian Everyday Essentials',
      tab: 'essentials',
      howYouEarn: 'Electricity, DStv/GOtv, WAEC/JAMB PINs, CAC, Gift Cards, POS float',
      typicalFee: '₦100 – ₦15,000 service fee / margin',
      liveMetric: `${essentialOrders.length} orders · ₦${stats.essentialsTotal.toLocaleString('en-NG')} volume`,
      settlementPath: 'Paystack checkout → your bank account (or WhatsApp transfer)',
      icon: Building2,
      accent: 'text-[#0F766E] bg-[#F0FDFA]',
    },
    {
      title: 'CV, LinkedIn A–Z & Business Plans',
      tab: 'prodocs',
      howYouEarn: '12 commercial studios, 51 templates, A4 PDF & Word (.docx) delivery',
      typicalFee: '₦10,000 – ₦150,000 per deliverable',
      liveMetric: `${stats.docsCount} generated docs ready to send`,
      settlementPath: 'Send payment link + deliverable right from Export Toolbar',
      icon: FileText,
      accent: 'text-[#4338CA] bg-[#EEF2FF]',
    },
    {
      title: 'Flyer Services & Agency Retainers',
      tab: 'services',
      howYouEarn: 'AI Automation, Web/App Dev, Branding, Data/BI, IT Support',
      typicalFee: '₦25,000 – ₦1,500,000+ per project',
      liveMetric: `${stats.activeServiceReqs} active service requests`,
      settlementPath: 'Invoice via Paystack link or direct bank transfer',
      icon: Sparkles,
      accent: 'text-[#B45309] bg-[#FFFBEB]',
    },
    {
      title: 'Digital eBooks & Training Guides',
      tab: 'ebooks',
      howYouEarn: 'Create once, sell repeatedly via email & WhatsApp inbox',
      typicalFee: '₦3,000 – ₦25,000 per copy',
      liveMetric: 'PDF sales copy + instant dispatch',
      settlementPath: 'Paystack checkout → direct Nigerian bank settlement',
      icon: CreditCard,
      accent: 'text-[#7C3AED] bg-[#F5F3FF]',
    },
    {
      title: '8 Ecosystem Platforms',
      tab: 'ecosystem',
      howYouEarn: 'Prospector, Exchange, Connect, Social Hub, LMS, Calloria, Kano Run/Keke',
      typicalFee: 'Subscriptions, commissions, courses & sponsorships',
      liveMetric: 'All 8 modules live inside Ecosystem Apps',
      settlementPath: 'Paystack checkout / direct partner transfers',
      icon: Globe,
      accent: 'text-[#0284C7] bg-[#F0F9FF]',
    },
  ];

  const channels = [
    {
      name: 'Paystack (Bank Settlement)',
      ok: Boolean(status?.paystack),
      role: 'Accepts Card, Bank Transfer & USSD and settles NGN straight to your Nigerian bank (GTBank, Access, Zenith, OPay, Moniepoint, etc.).',
      secretHint: 'PAYSTACK_SECRET_KEY',
    },
    {
      name: 'Resend (Email Inbox)',
      ok: Boolean(status?.resendEmail),
      role: 'Automatically emails CVs, Business Plans, invoices, and eBooks to customer inboxes.',
      secretHint: 'RESEND_API_KEY + RESEND_FROM_EMAIL',
    },
    {
      name: 'WhatsApp Business Cloud',
      ok: Boolean(status?.whatsappCloud),
      role: 'Sends automated order confirmations, payment links & deliverables straight to customer WhatsApp.',
      secretHint: 'WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID',
    },
    {
      name: 'VTpass (Auto Data & Bills)',
      ok: Boolean(status?.vtpass),
      role: 'Automatically vends MTN/Airtel/Glo data, electricity tokens, cable TV & exam PINs.',
      secretHint: 'VTPASS_API_KEY + VTPASS_PUBLIC_KEY + VTPASS_SECRET_KEY',
    },
    {
      name: 'Gemini AI Studios',
      ok: Boolean(status?.gemini),
      role: 'Powers CV/LinkedIn/Business Plan drafting, Social flyers, eBooks, Needs Radar & more.',
      secretHint: 'GEMINI_API_KEY',
    },
  ];

  return (
    <div className="space-y-6 animate-view-in">
      {/* Executive Payouts Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1220] via-[#0F2447] to-[#065F46] p-6 sm:p-8 text-white shadow-[0_18px_40px_-16px_rgba(11,18,32,0.45)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-[66ch]">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#6EE7B7]">
              Local Bank Payouts &amp; Direct Customer Delivery
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Get Paid Directly to Your Nigerian Bank Account
            </h1>
            <p className="text-sm text-slate-200/90 leading-relaxed">
              Every customer checkout via <strong>Paystack</strong> (Card, Bank Transfer, USSD, or OPay)
              automatically settles NGN straight into the Nigerian bank account linked in your Paystack
              dashboard (typically next business day / T+1). Deliver finished services, invoices, and
              files directly to any customer&apos;s <strong>Email</strong> or <strong>WhatsApp inbox</strong> below.
            </p>
          </div>
          <div className="bg-white/10 border border-white/20 rounded-2xl p-4 space-y-2 min-w-[260px]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6EE7B7]">
              <Landmark className="w-4 h-4" />
              <span>3-Step Payout Flow</span>
            </div>
            <ol className="text-xs text-slate-100 space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>Create checkout link or send invoice</li>
              <li>Customer pays via Card, Transfer or USSD</li>
              <li>Paystack settles NGN to your bank account</li>
            </ol>
          </div>
        </div>
      </section>

      {/* Channel Readiness Grid */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
              <span>Live Automation Readiness</span>
            </h2>
            <p className="text-xs text-[#64748B]">
              Keys stay securely server-side in <strong>Settings → Secrets</strong>. Even before adding
              keys, direct WhatsApp &amp; Email app delivery work right now.
            </p>
          </div>
          {loadingStatus && <span className="text-xs text-[#64748B]">Checking status...</span>}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {channels.map((ch) => (
            <div
              key={ch.name}
              className="rounded-xl border border-[#E4E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F172A]">{ch.name}</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${
                    ch.ok ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  {ch.ok ? 'LIVE' : 'ADD SECRET'}
                </span>
              </div>
              <p className="text-[11px] text-[#475569] leading-relaxed">{ch.role}</p>
              {!ch.ok && (
                <p className="text-[10px] font-mono text-[#64748B] bg-white border border-[#E4E8F0] rounded px-2 py-1">
                  Secret: {ch.secretHint}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Main Split: Revenue Map + Direct Delivery Desk */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: All 7 Revenue Streams */}
        <section className="xl:col-span-7 surface-card p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Where You Make Money in RuffNeck Entertainment App (7 Streams)
            </h2>
            <p className="text-xs text-[#64748B]">
              Each module is built separately in the sidebar with its own forms, automation, and outputs.
            </p>
          </div>
          <div className="space-y-3">
            {revenueStreams.map((stream) => {
              const Icon = stream.icon;
              return (
                <div
                  key={stream.title}
                  className="rounded-xl border border-[#E4E8F0] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#BFDBFE] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${stream.accent}`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xs font-bold text-[#0F172A]">{stream.title}</h3>
                        <span className="text-[10px] font-semibold text-[#065F46] bg-[#ECFDF5] px-2 py-0.5 rounded">
                          {stream.typicalFee}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569]">{stream.howYouEarn}</p>
                      <p className="text-[10px] text-[#64748B]">
                        <strong className="text-[#334155]">Live:</strong> {stream.liveMetric} ·{' '}
                        <strong className="text-[#334155]">Payout:</strong> {stream.settlementPath}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(stream.tab)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Standalone Direct Customer Delivery & Payment Link Sender */}
        <section className="xl:col-span-5 surface-card p-5 space-y-4 h-fit">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <Send className="w-4 h-4 text-[#059669]" />
              <span>Send Service / Payment Link to Customer</span>
            </h2>
            <p className="text-xs text-[#64748B]">
              Deliver invoices, updates, or digital products straight to a customer&apos;s Email or
              WhatsApp inbox.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Quick Service / Product Preset
              </label>
              <select
                value={presetId}
                onChange={(e) => applyPreset(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white"
              >
                {SERVICE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} — ₦{p.amountNgn.toLocaleString('en-NG')}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                  Customer Name
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Musa Ibrahim"
                  className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                  Amount (₦ NGN)
                </label>
                <input
                  type="number"
                  min={100}
                  value={amountNgn}
                  onChange={(e) => setAmountNgn(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                  Customer Email
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="client@gmail.com"
                  className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                  Customer WhatsApp
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0803 123 4567"
                  className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Subject / Deliverable Title
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                Message
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white leading-relaxed"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleGeneratePaystack()}
              disabled={busyAction !== null}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1220] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'paystack' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CreditCard className="w-4 h-4 text-[#34D399]" />
              )}
              <span>Generate Paystack Bank-Settlement Link</span>
            </button>

            {paymentUrl && (
              <div className="flex items-center justify-between gap-2 bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
                <span className="text-[10px] font-mono text-[#065F46] truncate">
                  {paymentUrl} {paymentRef ? `(${paymentRef})` : ''}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(paymentUrl);
                      setCopiedUrl(true);
                      window.setTimeout(() => setCopiedUrl(false), 1800);
                    } catch {
                      // ignore clipboard error
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-[#A7F3D0] text-[10px] font-semibold text-[#065F46] shrink-0 cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}

            {feedback && (
              <div
                className={`rounded-xl px-3 py-2.5 text-xs border flex items-start gap-2 ${
                  feedback.kind === 'ok'
                    ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                    : 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                }`}
              >
                {feedback.kind === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1.5">
                  <p>{feedback.text}</p>
                  {feedback.mailto && (
                    <a
                      href={mailtoHref}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B1220] text-white text-[11px] font-semibold"
                    >
                      <Mail className="w-3 h-3" />
                      <span>Open in Email App</span>
                    </a>
                  )}
                  {feedback.wa && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#16A34A] text-white text-[11px] font-semibold"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>Open WhatsApp Chat</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleSendEmail()}
                disabled={busyAction !== null}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'email' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Mail className="w-3.5 h-3.5" />
                )}
                <span>Send Email</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSendWhatsApp()}
                disabled={busyAction !== null}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'whatsapp' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <MessageCircle className="w-3.5 h-3.5" />
                )}
                <span>Send WhatsApp</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-[11px]">
              <a
                href={mailtoHref}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] font-medium"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Email App Fallback</span>
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] font-medium"
              >
                <ExternalLink className="w-3 h-3" />
                <span>WhatsApp App Fallback</span>
              </a>
            </div>
          </div>
        </section>
      </div>

      {/* Go-Live Local Bank Setup Checklist */}
      <section className="surface-card p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
          <Wallet className="w-4 h-4 text-[#059669]" />
          <span>How to Activate Automatic Deposits to Your Local Bank</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#334155] leading-relaxed">
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E8F0] p-4 space-y-1.5">
            <div className="font-bold text-[#0F172A]">1. Link Your Nigerian Bank on Paystack</div>
            <p>
              Create or sign in to your Paystack business account (CAC {RUFFNECK_BRAND.registration}),
              add your GTBank, Access, Zenith, UBA, FirstBank, OPay, or Moniepoint settlement account,
              then paste your live secret key as <code className="font-mono text-[11px]">PAYSTACK_SECRET_KEY</code> in{' '}
              <strong>Settings → Secrets</strong>.
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E8F0] p-4 space-y-1.5">
            <div className="font-bold text-[#0F172A]">2. Connect Auto-Delivery &amp; VTU</div>
            <p>
              Add <strong>Resend</strong> (<code className="font-mono text-[11px]">RESEND_API_KEY</code>,{' '}
              <code className="font-mono text-[11px]">RESEND_FROM_EMAIL</code>) for automated email,{' '}
              <strong>WhatsApp Cloud</strong> for instant WhatsApp messages, and <strong>VTpass</strong>{' '}
              to automate MTN/Airtel/Glo data, electricity tokens, cable TV, and exam PINs.
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E8F0] p-4 space-y-1.5">
            <div className="font-bold text-[#0F172A]">3. Start Earning Today (Zero Wait)</div>
            <p>
              Even before adding API keys, every module works: take orders inside <strong>Airtime &amp; Data</strong>,{' '}
              <strong>Nigeria Essentials</strong>, <strong>Services &amp; Flyers</strong>, or{' '}
              <strong>CV, LinkedIn &amp; Plans</strong>, export PDF/Word, and deliver straight via{' '}
              <strong>WhatsApp App</strong> or <strong>Email App</strong> fallback with direct bank transfer.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
