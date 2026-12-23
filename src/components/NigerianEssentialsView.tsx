import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BadgeCheck,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Fingerprint,
  Gift,
  GraduationCap,
  History,
  Landmark,
  Loader2,
  MessageCircle,
  MessageSquare,
  Plane,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Trophy,
  Tv,
  Wifi,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../apiClient';
import { RUFFNECK_BRAND } from '../brand';
import {
  calculateEssentialQuote,
  calculateSmsUnits,
  ESSENTIAL_CATEGORIES,
  ESSENTIAL_CATEGORY_BY_ID,
  ESSENTIAL_PLANS,
  ESSENTIAL_PROVIDERS,
  GIFT_CARD_USD_RATE_BUY,
  GIFT_CARD_USD_RATE_SELL,
  type EssentialCategory,
} from '../essentialsCatalog';
import {
  detectNigerianNetwork,
  formatNgn,
  isValidNigerianPhone,
  normalizeNigerianPhone,
} from '../telecomCatalog';
import type { EssentialOrder, EssentialOrderStatus, WorkspaceTab } from '../types';
import { formatDateTime } from '../utils';

interface NigerianEssentialsViewProps {
  userEmail: string;
  orders: EssentialOrder[];
  onCreateOrder: (
    data: Omit<EssentialOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string>;
  onUpdateOrder: (
    id: string,
    patch: Partial<Pick<EssentialOrder, 'status' | 'providerRef' | 'tokenCode' | 'notes'>>,
  ) => Promise<void>;
  onDeleteOrder: (id: string) => Promise<void>;
  onNavigate?: (tab: WorkspaceTab) => void;
}

interface EssentialsStatus {
  vtpassConfigured: boolean;
  paystackConfigured: boolean;
  whatsappCloudConfigured: boolean;
}

const WHATSAPP_DIGITS = RUFFNECK_BRAND.whatsappNumber;

function getCategoryIcon(category: EssentialCategory) {
  switch (category) {
    case 'electricity':
      return Zap;
    case 'cable_tv':
      return Tv;
    case 'airtime':
      return Smartphone;
    case 'exam_pins':
      return GraduationCap;
    case 'internet':
      return Wifi;
    case 'betting':
      return Trophy;
    case 'bulk_sms':
      return MessageSquare;
    case 'cac_tax':
      return Briefcase;
    case 'identity':
      return Fingerprint;
    case 'gift_cards':
      return Gift;
    case 'travel_logistics':
      return Plane;
    case 'bills_agency':
      return Landmark;
  }
}

function escapeCsvCell(val: string): string {
  const safe = /^[=@+\-]/.test(val) ? `'${val}` : val;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const csv = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function statusPillClasses(status: string): string {
  switch (status) {
    case 'completed':
      return 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]';
    case 'processing':
      return 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]';
    case 'cancelled':
      return 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]';
    default:
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
  }
}

export function NigerianEssentialsView({
  userEmail,
  orders,
  onCreateOrder,
  onUpdateOrder,
  onDeleteOrder,
  onNavigate,
}: NigerianEssentialsViewProps) {
  const [viewMode, setViewMode] = useState<'services' | 'history'>('services');
  const [groupFilter, setGroupFilter] = useState<'all' | 'vtpass_direct' | 'assisted'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<EssentialCategory>('electricity');
  const [readiness, setReadiness] = useState<EssentialsStatus | null>(null);

  // Order form state
  const [providerId, setProviderId] = useState('kedco');
  const [planId, setPlanId] = useState('');
  const [meterType, setMeterType] = useState<'prepaid' | 'postpaid'>('prepaid');
  const [customerRef, setCustomerRef] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [amountInput, setAmountInput] = useState('5000');
  const [usdInput, setUsdInput] = useState('25');
  const [cardAction, setCardAction] = useState<'buy' | 'sell'>('buy');
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [smsDraft, setSmsDraft] = useState('');

  // Verify & submission state
  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [initializingPaystack, setInitializingPaystack] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<{
    order: EssentialOrder;
    note: string;
    paystackUrl?: string;
  } | null>(null);

  // History filter
  const [historyFilter, setHistoryFilter] = useState<'all' | EssentialCategory>('all');

  useEffect(() => {
    fetch('/api/essentials/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: EssentialsStatus | null) => {
        if (d) setReadiness(d);
      })
      .catch(() => {});
  }, []);

  const activeCategoryMeta = ESSENTIAL_CATEGORY_BY_ID[selectedCategory];

  const categoryProviders = useMemo(
    () => ESSENTIAL_PROVIDERS.filter((p) => p.category === selectedCategory),
    [selectedCategory],
  );

  const providerPlans = useMemo(
    () =>
      ESSENTIAL_PLANS.filter(
        (p) => p.category === selectedCategory && p.providerId === providerId,
      ),
    [selectedCategory, providerId],
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ESSENTIAL_CATEGORIES.filter((cat) => {
      if (groupFilter !== 'all' && cat.flowType !== groupFilter) return false;
      if (!q) return true;
      return (
        cat.title.toLowerCase().includes(q) ||
        cat.shortTitle.toLowerCase().includes(q) ||
        cat.tagline.toLowerCase().includes(q) ||
        cat.badgeText.toLowerCase().includes(q)
      );
    });
  }, [groupFilter, searchQuery]);

  // Reset provider & plan when switching category
  const selectCategory = (cat: EssentialCategory) => {
    setSelectedCategory(cat);
    const firstProv =
      ESSENTIAL_PROVIDERS.find((p) => p.category === cat && p.featured) ||
      ESSENTIAL_PROVIDERS.find((p) => p.category === cat);
    if (firstProv) {
      setProviderId(firstProv.id);
      const firstPlan =
        ESSENTIAL_PLANS.find((p) => p.category === cat && p.providerId === firstProv.id && p.popular) ||
        ESSENTIAL_PLANS.find((p) => p.category === cat && p.providerId === firstProv.id);
      setPlanId(firstPlan?.id || '');
    } else {
      setProviderId('');
      setPlanId('');
    }
    setCustomerRef('');
    setVerifyMessage(null);
    setFormError(null);
    setLastReceipt(null);
    setQuantity(1);
    setNotes('');
    if (cat === 'electricity') setAmountInput('5000');
    else if (cat === 'airtime') setAmountInput('1000');
    else if (cat === 'betting') setAmountInput('2000');
    else if (cat === 'bills_agency') setAmountInput('10000');
    else if (cat === 'gift_cards') setUsdInput('25');
  };

  const handleSelectProvider = (nextProvId: string) => {
    setProviderId(nextProvId);
    const firstPlan =
      ESSENTIAL_PLANS.find(
        (p) => p.category === selectedCategory && p.providerId === nextProvId && p.popular,
      ) || ESSENTIAL_PLANS.find((p) => p.category === selectedCategory && p.providerId === nextProvId);
    setPlanId(firstPlan?.id || '');
    setVerifyMessage(null);
    setFormError(null);
  };

  const handleCustomerRefChange = (value: string) => {
    setCustomerRef(value);
    setVerifyMessage(null);
    setFormError(null);
    if (selectedCategory === 'airtime') {
      const detected = detectNigerianNetwork(value);
      if (detected) {
        const mapped = `airtime-${detected}`;
        if (ESSENTIAL_PROVIDERS.some((p) => p.id === mapped)) {
          setProviderId(mapped);
        }
      }
    }
  };

  const numericAmount = Math.max(0, Number(amountInput.replace(/[^\d]/g, '')) || 0);
  const numericUsd = Math.max(5, Number(usdInput.replace(/[^\d]/g, '')) || 25);

  const liveQuote = useMemo(
    () =>
      calculateEssentialQuote({
        category: selectedCategory,
        providerId,
        planId,
        amountNgn: numericAmount,
        usdAmount: numericUsd,
        cardAction,
        quantity,
      }),
    [selectedCategory, providerId, planId, numericAmount, numericUsd, cardAction, quantity],
  );

  const smsStats = useMemo(() => calculateSmsUnits(smsDraft), [smsDraft]);

  const activeProvider = useMemo(
    () => ESSENTIAL_PROVIDERS.find((p) => p.id === providerId),
    [providerId],
  );

  const activePlan = useMemo(
    () => ESSENTIAL_PLANS.find((p) => p.id === planId),
    [planId],
  );

  const filteredOrders = useMemo(() => {
    if (historyFilter === 'all') return orders;
    return orders.filter((o) => o.category === historyFilter);
  }, [orders, historyFilter]);

  const totalOrderValue = useMemo(
    () => orders.reduce((sum, o) => sum + (o.status !== 'cancelled' ? o.totalNgn : 0), 0),
    [orders],
  );
  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'pending_payment' || o.status === 'processing').length,
    [orders],
  );

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const canVerify =
    ['electricity', 'cable_tv', 'internet'].includes(selectedCategory) &&
    customerRef.trim().length >= 5;

  const handleVerifyRef = async () => {
    if (!canVerify) return;
    setVerifying(true);
    setVerifyMessage(null);
    setFormError(null);
    try {
      const resp = await apiFetch('/api/essentials/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: selectedCategory,
          providerId,
          customerRef: customerRef.trim(),
          meterType: selectedCategory === 'electricity' ? meterType : undefined,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        configured?: boolean;
        customerName?: string;
        address?: string;
        message?: string;
        error?: string;
      };
      if (!resp.ok) {
        setVerifyMessage(json.error || 'Could not verify right now. You can continue below.');
        return;
      }
      if (json.configured && json.customerName) {
        setVerifyMessage(
          `Verified: ${json.customerName}${json.address ? ` · ${json.address}` : ''}`,
        );
      } else {
        setVerifyMessage(
          json.message ||
            'Automatic lookup is optional. Submit below and confirm on WhatsApp if needed.',
        );
      }
    } catch {
      setVerifyMessage('Lookup temporarily unavailable. You can still submit your request safely.');
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setLastReceipt(null);

    if (!providerId) {
      setFormError('Choose a provider first.');
      return;
    }
    if (customerRef.trim().length < 2) {
      setFormError(`Please enter your ${activeCategoryMeta.customerRefLabel.toLowerCase()}.`);
      return;
    }
    if (selectedCategory === 'airtime' && !isValidNigerianPhone(customerRef)) {
      setFormError('Enter a valid 11-digit Nigerian phone number (e.g. 08031234567).');
      return;
    }
    if (providerPlans.length > 0 && !planId) {
      setFormError('Please select a package or plan below.');
      return;
    }

    const combinedNotes =
      selectedCategory === 'bulk_sms' && smsDraft.trim()
        ? `SMS Draft (${smsStats.chars} chars / ${smsStats.pages} pg): ${smsDraft.trim().slice(0, 280)}${notes.trim() ? ` | ${notes.trim()}` : ''}`
        : notes.trim();

    setSubmitting(true);
    try {
      const resp = await apiFetch('/api/essentials/prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: selectedCategory,
          providerId,
          planId: planId || '',
          customerRef: customerRef.trim(),
          meterType,
          amountNgn:
            ['electricity', 'airtime', 'betting', 'bills_agency'].includes(selectedCategory)
              ? numericAmount
              : undefined,
          usdAmount: selectedCategory === 'gift_cards' ? numericUsd : undefined,
          cardAction,
          quantity,
          recipientPhone: recipientPhone ? normalizeNigerianPhone(recipientPhone) : '',
          notes: combinedNotes,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        order?: Omit<EssentialOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
        message?: string;
        error?: string;
      };
      if (!resp.ok || !json.order) {
        throw new Error(json.error || 'Could not submit your request.');
      }

      const savedId = await onCreateOrder(json.order);
      setLastReceipt({
        order: {
          ...json.order,
          id: savedId,
          ownerId: '',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        note: json.message || 'Order saved successfully.',
      });
      if (activeCategoryMeta.sensitiveRef) {
        setCustomerRef('');
      }
      setSmsDraft('');
      setNotes('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayWithPaystack = async (order: EssentialOrder) => {
    setInitializingPaystack(true);
    setFormError(null);
    try {
      const resp = await apiFetch('/api/integrations/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail || RUFFNECK_BRAND.email,
          amountNgn: order.totalNgn,
          referenceLabel: `${order.refCode} · ${order.planName} (${order.customerRef})`,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        authorizationUrl?: string;
        reference?: string;
        error?: string;
      };
      if (!resp.ok || !json.authorizationUrl) {
        throw new Error(
          json.error ||
            'Paystack checkout connects once PAYSTACK_SECRET_KEY is configured. Use WhatsApp confirmation meanwhile.',
        );
      }
      if (json.reference) {
        await onUpdateOrder(order.id, { providerRef: json.reference, status: 'processing' });
      }
      setLastReceipt((prev) =>
        prev ? { ...prev, paystackUrl: json.authorizationUrl } : prev,
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not open Paystack checkout.');
    } finally {
      setInitializingPaystack(false);
    }
  };

  const buildWhatsAppHref = (order: EssentialOrder) => {
    const catMeta = ESSENTIAL_CATEGORY_BY_ID[order.category as EssentialCategory];
    const lines = [
      'Hello RuffNeck Entertainment,',
      `I want to process my ${catMeta?.title || order.category} order:`,
      `Ref: ${order.refCode}`,
      `Provider: ${order.providerName}`,
      `Package: ${order.planName}`,
      `Reference/ID: ${order.customerRef}`,
      `Total: ${formatNgn(order.totalNgn)}`,
      order.recipientPhone ? `Contact Phone: ${order.recipientPhone}` : '',
      order.notes ? `Notes: ${order.notes}` : '',
    ].filter(Boolean);
    return `https://wa.me/${WHATSAPP_DIGITS}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const handleExportCsv = () => {
    downloadCsv(
      `ruffneck-nigeria-essentials-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Reference',
        'Service',
        'Provider',
        'Package',
        'Customer Ref',
        'Base NGN',
        'Fee/Discount NGN',
        'Total NGN',
        'Token/Provider Ref',
        'Status',
      ],
      filteredOrders.map((o) => [
        o.refCode,
        ESSENTIAL_CATEGORY_BY_ID[o.category as EssentialCategory]?.shortTitle || o.category,
        o.providerName,
        o.planName,
        o.customerRef,
        String(o.amountNgn),
        String(o.feeOrDiscountNgn),
        String(o.totalNgn),
        o.tokenCode || o.providerRef || '',
        o.status,
      ]),
    );
  };

  const hasPlanList = providerPlans.length > 0;
  const showsCustomAmount = ['electricity', 'airtime', 'betting', 'bills_agency'].includes(
    selectedCategory,
  );
  const showsQty = ['exam_pins', 'bulk_sms'].includes(selectedCategory);

  return (
    <div className="space-y-6">
      {/* Executive Dark Hero Header */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1220] via-[#101E38] to-[#0E2A47] p-6 sm:p-7 text-white border border-slate-800/70">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#38BDF8] mb-2">
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>12 Everyday Nigerian Essential Services</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Nigeria Daily Essentials Hub
            </h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Pay electricity (all 11 DisCos), Cable TV, Airtime (2% off), Exam e-PINs, Broadband,
              Betting, Bulk SMS, CAC &amp; TIN filing, NIN/BVN assistance, Gift &amp; USD cards,
              Travel &amp; Cargo, and POS/School Fees/Solar — all in one seamless dashboard.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-400">Live Services</div>
              <div className="text-lg font-bold tabular-nums text-sky-300 mt-0.5">12 + 2</div>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-400">Total Value</div>
              <div className="text-lg font-bold tabular-nums text-emerald-300 mt-0.5">
                {formatNgn(totalOrderValue)}
              </div>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-400">In Progress</div>
              <div className="text-lg font-bold tabular-nums text-amber-300 mt-0.5">
                {pendingOrdersCount}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-[#E4E8F0] shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode('services')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-[13px] font-semibold rounded-lg transition-all cursor-pointer ${
              viewMode === 'services'
                ? 'bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
            }`}
          >
            <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>All 12 Services</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-[13px] font-semibold rounded-lg transition-all cursor-pointer ${
              viewMode === 'history'
                ? 'bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
            }`}
          >
            <History className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Orders ({orders.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('telecom')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E4E8F0] text-xs font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Recharge Card → Cash &amp; Data</span>
            </button>
          )}
        </div>
      </div>

      {viewMode === 'services' ? (
        <>
          {/* Filter + Search Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all' as const, label: 'All 12 Needs' },
                { id: 'vtpass_direct' as const, label: 'Instant Bills & VTU (6)' },
                { id: 'assisted' as const, label: 'Business & Everyday (6)' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setGroupFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    groupFilter === f.id
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-[#475569] border-[#E4E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search KEDCO, DStv, WAEC, CAC..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#E4E8F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
          </div>

          {/* 12 Service Selector Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
            {filteredCategories.map((cat) => {
              const Icon = getCategoryIcon(cat.id);
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => selectCategory(cat.id)}
                  className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer group ${
                    active
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]/70 shadow-sm'
                      : 'border-[#E4E8F0] bg-white hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${cat.softBg} ${cat.textHex}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-[10px] font-bold text-[#64748B] tabular-nums">
                      #{String(cat.number).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#0F172A] leading-tight">
                    {cat.shortTitle}
                  </div>
                  <div className="text-[10px] font-medium text-[#64748B] mt-1 truncate">
                    {cat.badgeText}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Service Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
              {/* Step 1: Provider */}
              <div className="surface-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        {activeCategoryMeta.title}
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">{activeCategoryMeta.tagline}</p>
                    </div>
                  </div>
                  <span
                    className={`hidden sm:inline-flex px-2.5 py-1 rounded-md text-[10px] font-semibold shrink-0 ${activeCategoryMeta.softBg} ${activeCategoryMeta.textHex}`}
                  >
                    {activeCategoryMeta.badgeText}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {categoryProviders.map((prov) => {
                    const active = providerId === prov.id;
                    return (
                      <button
                        key={prov.id}
                        type="button"
                        onClick={() => handleSelectProvider(prov.id)}
                        className={`text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                          active
                            ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 shadow-xs'
                            : 'border-[#E4E8F0] bg-white hover:border-[#CBD5E1]'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#0F172A]">{prov.shortName}</div>
                        <div className="text-[11px] text-[#64748B] mt-0.5 line-clamp-1">
                          {prov.region || prov.note || prov.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Plan / Amount / Gift Card Options */}
              <div className="surface-card p-5 space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      {selectedCategory === 'gift_cards'
                        ? 'Choose Action & USD Amount'
                        : hasPlanList
                          ? 'Choose Package / Plan'
                          : 'Enter Amount'}
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      {selectedCategory === 'electricity'
                        ? 'Pick Prepaid or Postpaid and your top-up amount.'
                        : selectedCategory === 'airtime'
                          ? 'Automatic 2% discount is deducted from your payable amount.'
                          : selectedCategory === 'gift_cards'
                            ? `Live rates: Buy/Fund ₦${GIFT_CARD_USD_RATE_BUY}/$ · Swap to Naira ₦${GIFT_CARD_USD_RATE_SELL}/$`
                            : 'Transparent Naira pricing calculated automatically.'}
                    </p>
                  </div>
                </div>

                {selectedCategory === 'electricity' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['prepaid', 'postpaid'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setMeterType(t)}
                        className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer capitalize ${
                          meterType === t
                            ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-[#CBD5E1] bg-white text-[#475569]'
                        }`}
                      >
                        {t} Meter
                      </button>
                    ))}
                  </div>
                )}

                {selectedCategory === 'gift_cards' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { id: 'buy' as const, label: `Buy / Fund ($1 = ₦${GIFT_CARD_USD_RATE_BUY})` },
                        { id: 'sell' as const, label: `Swap to Cash ($1 = ₦${GIFT_CARD_USD_RATE_SELL})` },
                      ].map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setCardAction(a.id)}
                          className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            cardAction === a.id
                              ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                              : 'border-[#CBD5E1] bg-white text-[#475569]'
                          }`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(activeCategoryMeta.quickAmounts || []).map((usd) => (
                        <button
                          key={usd}
                          type="button"
                          onClick={() => setUsdInput(String(usd))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer tabular-nums ${
                            numericUsd === usd
                              ? 'bg-[#0F172A] text-white border-[#0F172A]'
                              : 'bg-[#F8FAFC] text-[#334155] border-[#E4E8F0]'
                          }`}
                        >
                          ${usd}
                        </button>
                      ))}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">
                        USD Amount ($5 – $2,000)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={2000}
                        value={usdInput}
                        onChange={(e) => setUsdInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm font-semibold tabular-nums rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                      />
                    </div>
                  </div>
                )}

                {hasPlanList && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {providerPlans.map((plan) => {
                      const active = planId === plan.id;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setPlanId(plan.id)}
                          className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                            active
                              ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 shadow-xs'
                              : 'border-[#E4E8F0] bg-white hover:border-[#CBD5E1]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-[#0F172A] leading-snug">
                              {plan.name}
                            </span>
                            <span className="text-xs font-extrabold text-[#1D4ED8] tabular-nums shrink-0">
                              {formatNgn(plan.priceNgn)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#64748B] mt-1">{plan.description}</p>
                          {plan.validity && (
                            <span className="inline-block mt-1.5 text-[10px] font-medium text-[#475569] bg-[#F1F5F9] px-2 py-0.5 rounded">
                              {plan.validity}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {showsCustomAmount && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {(activeCategoryMeta.quickAmounts || []).map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setAmountInput(String(amt))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                            numericAmount === amt
                              ? 'bg-[#0F172A] text-white border-[#0F172A]'
                              : 'bg-[#F8FAFC] text-[#334155] border-[#E4E8F0] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          {formatNgn(amt)}
                        </button>
                      ))}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">
                        Amount (₦)
                      </label>
                      <input
                        type="number"
                        min={100}
                        max={1000000}
                        step={50}
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm font-semibold tabular-nums rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                      />
                    </div>
                  </div>
                )}

                {showsQty && (
                  <div className="flex items-center justify-between gap-4 pt-1">
                    <div>
                      <div className="text-xs font-semibold text-[#0F172A]">Quantity</div>
                      <div className="text-[11px] text-[#64748B]">
                        {selectedCategory === 'bulk_sms'
                          ? 'Multiply selected SMS unit pack'
                          : 'Number of exam e-PINs/tokens'}
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-8 h-8 rounded-lg border border-[#CBD5E1] bg-white text-sm font-bold cursor-pointer hover:bg-[#F8FAFC]"
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-sm font-bold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                        className="w-8 h-8 rounded-lg border border-[#CBD5E1] bg-white text-sm font-bold cursor-pointer hover:bg-[#F8FAFC]"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Step 3: Details & Verification */}
              <div className="surface-card p-5 space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Account / Delivery Details
                    </h3>
                    <p className="text-xs text-[#64748B]">{activeCategoryMeta.customerRefHelp}</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    {activeCategoryMeta.customerRefLabel}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customerRef}
                      onChange={(e) => handleCustomerRefChange(e.target.value)}
                      placeholder={activeCategoryMeta.customerRefPlaceholder}
                      className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                    {['electricity', 'cable_tv', 'internet'].includes(selectedCategory) && (
                      <button
                        type="button"
                        onClick={handleVerifyRef}
                        disabled={verifying || !canVerify}
                        className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify'}
                      </button>
                    )}
                  </div>
                  {activeCategoryMeta.sensitiveRef && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#15803D]">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Privacy Shield: Only the last 4 digits/characters are stored in order
                        history.
                      </span>
                    </div>
                  )}
                  {verifyMessage && (
                    <p className="mt-1.5 text-[11px] text-[#1D4ED8] flex items-center gap-1">
                      <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{verifyMessage}</span>
                    </p>
                  )}
                </div>

                {selectedCategory === 'bulk_sms' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-[#334155]">
                        Draft SMS Message (optional)
                      </label>
                      <span className="text-[11px] font-semibold text-[#1D4ED8] tabular-nums">
                        {smsStats.chars} chars · {smsStats.pages} page(s)
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      value={smsDraft}
                      onChange={(e) => setSmsDraft(e.target.value)}
                      placeholder="Type your SMS message to check character count & pages (160 chars = 1 page)..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Your Phone Number (for receipt / token)
                    </label>
                    <input
                      type="tel"
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder="e.g. 0803 123 4567"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Extra Note (optional)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Send token to WhatsApp"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                </div>

                {formError && (
                  <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-xs font-medium text-[#B91C1C]">
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full btn-primary-modern py-3 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Preparing Order…</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {selectedCategory === 'gift_cards' && cardAction === 'sell'
                          ? `Submit Swap · Est. Payout ${formatNgn(liveQuote.totalPayableNgn)}`
                          : `Submit ${activeCategoryMeta.shortTitle} · ${formatNgn(liveQuote.totalPayableNgn)}`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Right Sticky Summary + Receipt */}
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
              {lastReceipt && (
                <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#10B981] p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-[#059669] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-[#065F46]">Order Saved!</h4>
                      <p className="text-xs text-[#047857] mt-0.5">
                        Ref <span className="font-mono font-bold">{lastReceipt.order.refCode}</span>
                      </p>
                      <p className="text-[11px] text-[#065F46] mt-1">{lastReceipt.note}</p>
                    </div>
                  </div>
                  {lastReceipt.order.tokenCode && (
                    <div className="rounded-xl bg-white border border-[#A7F3D0] p-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-[#047857]">
                          Meter Token / e-PIN
                        </div>
                        <div className="text-sm font-mono font-bold text-[#0F172A]">
                          {lastReceipt.order.tokenCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText('token', lastReceipt.order.tokenCode)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] text-[#065F46] text-xs font-semibold cursor-pointer"
                      >
                        {copiedKey === 'token' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {lastReceipt.paystackUrl ? (
                      <a
                        href={lastReceipt.paystackUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B1220] text-white text-xs font-semibold"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Open Paystack</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled={initializingPaystack}
                        onClick={() => handlePayWithPaystack(lastReceipt.order)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B1220] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {initializingPaystack ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CreditCard className="w-3.5 h-3.5" />
                        )}
                        <span>Pay with Paystack</span>
                      </button>
                    )}
                    <a
                      href={buildWhatsAppHref(lastReceipt.order)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Confirm on WhatsApp</span>
                    </a>
                  </div>
                </div>
              )}

              {/* Live Price Summary Card */}
              <div className="rounded-2xl bg-[#0B1220] text-white p-5 sm:p-6 space-y-4 border border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                      Live Order Summary
                    </div>
                    <div className="text-base font-bold mt-0.5">
                      {activeProvider?.name || activeCategoryMeta.shortTitle}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-sky-500/20 text-sky-300 border border-sky-400/20">
                    {activeCategoryMeta.flowType === 'vtpass_direct' ? 'Direct VTU' : 'Assisted'}
                  </span>
                </div>

                <div className="rounded-xl bg-white/[0.06] border border-white/10 p-4 text-center">
                  <div className="text-xs text-slate-400">
                    {selectedCategory === 'gift_cards' && cardAction === 'sell'
                      ? 'Estimated Naira Payout'
                      : 'Total Payable'}
                  </div>
                  <div className="text-3xl sm:text-4xl font-extrabold text-emerald-300 tabular-nums mt-1">
                    {formatNgn(liveQuote.totalPayableNgn)}
                  </div>
                  <div className="text-xs text-slate-300 mt-1">{liveQuote.label}</div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Selected Package</span>
                    <span className="font-semibold text-white text-right max-w-[60%] truncate">
                      {activePlan?.name ||
                        (selectedCategory === 'electricity'
                          ? `${activeProvider?.shortName} ${meterType}`
                          : selectedCategory === 'gift_cards'
                            ? `${activeProvider?.shortName} $${numericUsd}`
                            : activeCategoryMeta.shortTitle)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Base Amount</span>
                    <span className="font-semibold text-white tabular-nums">
                      {formatNgn(liveQuote.baseAmountNgn)}
                    </span>
                  </div>
                  {liveQuote.feeOrDiscountNgn !== 0 && (
                    <div className="flex justify-between text-slate-300">
                      <span>{liveQuote.feeOrDiscountNgn < 0 ? 'Instant Discount' : 'Service Fee'}</span>
                      <span
                        className={`font-semibold tabular-nums ${
                          liveQuote.feeOrDiscountNgn < 0 ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {liveQuote.feeOrDiscountNgn < 0 ? '−' : '+'}
                        {formatNgn(Math.abs(liveQuote.feeOrDiscountNgn))}
                      </span>
                    </div>
                  )}
                </div>

                {!readiness?.vtpassConfigured && (
                  <div className="rounded-xl bg-white/[0.05] border border-white/10 p-3 text-[11px] text-slate-300 leading-relaxed">
                    Every order saves immediately to your account history with Paystack &amp;
                    WhatsApp fulfillment ready. Connect VTpass keys in Settings → Secrets anytime
                    for automatic token/bill delivery.
                  </div>
                )}
              </div>

              {/* 12-Service Quick Directory Note */}
              <div className="surface-card p-4 space-y-2 text-xs text-[#475569]">
                <div className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                  <span>Built for Safe Nigerian Transactions</span>
                </div>
                <p className="leading-relaxed">
                  All prices and fees are calculated server-side. Sensitive references (NIN, BVN,
                  and gift card codes) are masked to the last 4 digits before saving.
                </p>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* ORDER HISTORY VIEW */
        <div className="surface-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Saved Essential Orders ({filteredOrders.length})
              </h3>
              <select
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value as 'all' | EssentialCategory)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#CBD5E1] bg-white"
              >
                <option value="all">All 12 Services</option>
                {ESSENTIAL_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortTitle}
                  </option>
                ))}
              </select>
            </div>
            {filteredOrders.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="text-center py-12 text-sm text-[#64748B]">
              No orders yet. Pick any of the 12 Nigerian essentials to create your first order.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] text-[#475569] border-y border-[#E4E8F0]">
                  <tr>
                    <th className="py-2.5 px-3 text-left font-semibold">Reference</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Service / Plan</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Account / ID</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Total</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Status</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-[#0F172A]">{order.refCode}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {order.createdAt ? formatDateTime(order.createdAt) : 'Just now'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#0F172A]">{order.planName}</div>
                        <div className="text-[11px] text-[#64748B]">{order.providerName}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-mono text-[#334155]">{order.customerRef}</div>
                        {order.tokenCode && (
                          <div className="text-[11px] font-mono text-[#059669] mt-0.5">
                            Token: {order.tokenCode}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-bold tabular-nums text-[#0F172A]">
                        {formatNgn(order.totalNgn)}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            void onUpdateOrder(order.id, {
                              status: e.target.value as EssentialOrderStatus,
                            })
                          }
                          className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${statusPillClasses(order.status)}`}
                        >
                          <option value="pending_payment">Pending Payment</option>
                          <option value="processing">Processing</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={buildWhatsAppHref(order)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Confirm on WhatsApp"
                            className="p-1.5 rounded-lg bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => copyText(order.id, `${order.refCode} · ${order.planName} · ${formatNgn(order.totalNgn)}`)}
                            title="Copy Receipt"
                            className="p-1.5 rounded-lg bg-[#F1F5F9] text-[#334155] hover:bg-[#E2E8F0] cursor-pointer"
                          >
                            {copiedKey === order.id ? (
                              <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteOrder(order.id)}
                            title="Delete Order"
                            className="p-1.5 rounded-lg bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FECACA] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
