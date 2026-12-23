import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  History,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Wifi,
} from 'lucide-react';
import { apiFetch } from '../apiClient';
import { RUFFNECK_BRAND } from '../brand';
import {
  AIRTIME_RATE_TIERS,
  calculateAirtimeCashQuote,
  DATA_PLANS,
  detectNigerianNetwork,
  formatNgn,
  isValidNigerianPhone,
  NETWORK_BY_ID,
  NIGERIAN_BANKS,
  NIGERIAN_NETWORKS,
  normalizeNigerianPhone,
  type AirtimeExchangeMethod,
  type DataPlan,
  type DataPlanCategory,
  type TelecomNetwork,
} from '../telecomCatalog';
import type {
  AirtimeOrderStatus,
  AirtimeToCashOrder,
  DataOrder,
  DataOrderStatus,
} from '../types';
import { formatDateTime } from '../utils';

interface TelecomExchangeViewProps {
  userEmail: string;
  airtimeOrders: AirtimeToCashOrder[];
  dataOrders: DataOrder[];
  onCreateAirtimeOrder: (
    data: Omit<AirtimeToCashOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string>;
  onUpdateAirtimeOrder: (
    id: string,
    patch: Partial<Pick<AirtimeToCashOrder, 'status' | 'adminNote'>>,
  ) => Promise<void>;
  onDeleteAirtimeOrder: (id: string) => Promise<void>;
  onCreateDataOrder: (
    data: Omit<DataOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string>;
  onUpdateDataOrder: (
    id: string,
    patch: Partial<Pick<DataOrder, 'status' | 'providerRef'>>,
  ) => Promise<void>;
  onDeleteDataOrder: (id: string) => Promise<void>;
}

type TelecomSubTab = 'exchange' | 'data' | 'history';

interface TelecomReadiness {
  paystackConfigured: boolean;
  vtpassConfigured: boolean;
  whatsappCloudConfigured: boolean;
}

const LAST_BANK_STORAGE_KEY = 'ruffneck_last_ng_bank_v1';
const QUICK_AMOUNTS = [500, 1000, 2000, 5000, 10000, 20000, 50000];
const WHATSAPP_DIGITS = RUFFNECK_BRAND.whatsappNumber;

function escapeCsvCell(val: string): string {
  const safe = /^[=@+\-]/.test(val) ? `'${val}` : val;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join('\n');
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
    case 'paid':
    case 'delivered':
      return 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]';
    case 'verifying':
    case 'processing':
      return 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]';
    case 'rejected':
    case 'failed':
      return 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]';
    default:
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
  }
}

export function TelecomExchangeView({
  userEmail,
  airtimeOrders,
  dataOrders,
  onCreateAirtimeOrder,
  onUpdateAirtimeOrder,
  onDeleteAirtimeOrder,
  onCreateDataOrder,
  onUpdateDataOrder,
  onDeleteDataOrder,
}: TelecomExchangeViewProps) {
  const [subTab, setSubTab] = useState<TelecomSubTab>('exchange');
  const [readiness, setReadiness] = useState<TelecomReadiness | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // --- Airtime-to-Cash State ---
  const [exNetwork, setExNetwork] = useState<TelecomNetwork>('mtn');
  const [exMethod, setExMethod] = useState<AirtimeExchangeMethod>('recharge_pin');
  const [exAmountInput, setExAmountInput] = useState<string>('5000');
  const [rawPins, setRawPins] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [bankCode, setBankCode] = useState('058');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [verifyingBank, setVerifyingBank] = useState(false);
  const [bankHint, setBankHint] = useState<string | null>(null);
  const [exSubmitting, setExSubmitting] = useState(false);
  const [exError, setExError] = useState<string | null>(null);
  const [lastExchangeReceipt, setLastExchangeReceipt] = useState<AirtimeToCashOrder | null>(null);

  // --- Data Purchase State ---
  const [dataNetwork, setDataNetwork] = useState<TelecomNetwork>('mtn');
  const [autoDetectedNet, setAutoDetectedNet] = useState<TelecomNetwork | null>(null);
  const [recipientPhone, setRecipientPhone] = useState('');
  const [dataCategory, setDataCategory] = useState<'all' | 'popular' | DataPlanCategory>('all');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('mtn-2gb-sme');
  const [dataSubmitting, setDataSubmitting] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [lastDataReceipt, setLastDataReceipt] = useState<{
    order: DataOrder;
    note: string;
    paystackUrl?: string;
  } | null>(null);
  const [initializingPaystack, setInitializingPaystack] = useState(false);

  // --- History Filters ---
  const [historyFilter, setHistoryFilter] = useState<'all' | 'exchange' | 'data'>('all');

  useEffect(() => {
    fetch('/api/telecom/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: TelecomReadiness | null) => {
        if (d) setReadiness(d);
      })
      .catch(() => {});

    try {
      const saved = window.localStorage.getItem(LAST_BANK_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          bankCode?: string;
          accountNumber?: string;
          accountName?: string;
        };
        if (parsed.bankCode) setBankCode(parsed.bankCode);
        if (parsed.accountNumber) setAccountNumber(parsed.accountNumber);
        if (parsed.accountName) setAccountName(parsed.accountName);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  const numericAmount = Math.max(0, Number(exAmountInput.replace(/[^\d]/g, '')) || 0);
  const liveQuote = useMemo(
    () => calculateAirtimeCashQuote(exNetwork, numericAmount || 100),
    [exNetwork, numericAmount],
  );
  const activeNetInfo = NETWORK_BY_ID[exNetwork];

  const filteredDataPlans = useMemo(() => {
    return DATA_PLANS.filter((p) => {
      if (p.network !== dataNetwork) return false;
      if (dataCategory === 'all') return true;
      if (dataCategory === 'popular') return Boolean(p.popular);
      return p.category === dataCategory;
    });
  }, [dataNetwork, dataCategory]);

  const selectedPlan: DataPlan = useMemo(() => {
    return (
      DATA_PLANS.find((p) => p.id === selectedPlanId) ||
      filteredDataPlans[0] ||
      DATA_PLANS[0]
    );
  }, [selectedPlanId, filteredDataPlans]);

  // Keep a valid plan selected when switching networks
  useEffect(() => {
    const match = DATA_PLANS.find((p) => p.id === selectedPlanId && p.network === dataNetwork);
    if (!match) {
      const firstPopular =
        DATA_PLANS.find((p) => p.network === dataNetwork && p.popular) ||
        DATA_PLANS.find((p) => p.network === dataNetwork);
      if (firstPopular) setSelectedPlanId(firstPopular.id);
    }
  }, [dataNetwork, selectedPlanId]);

  const recentPhoneNumbers = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ phone: string; network: TelecomNetwork }> = [];
    for (const o of dataOrders) {
      if (o.recipientPhone && !seen.has(o.recipientPhone)) {
        seen.add(o.recipientPhone);
        out.push({ phone: o.recipientPhone, network: o.network });
      }
      if (out.length >= 5) break;
    }
    return out;
  }, [dataOrders]);

  const totalExchangedNgn = useMemo(
    () => airtimeOrders.reduce((acc, o) => acc + (o.status !== 'rejected' ? o.payoutAmountNgn : 0), 0),
    [airtimeOrders],
  );
  const pendingCount = useMemo(
    () =>
      airtimeOrders.filter((o) => o.status === 'pending' || o.status === 'verifying').length +
      dataOrders.filter((o) => o.status === 'pending_payment' || o.status === 'processing').length,
    [airtimeOrders, dataOrders],
  );

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleRecipientPhoneChange = (value: string) => {
    const cleaned = value.replace(/[^\d+\s-]/g, '').slice(0, 18);
    setRecipientPhone(cleaned);
    const detected = detectNigerianNetwork(cleaned);
    setAutoDetectedNet(detected);
    if (detected) {
      setDataNetwork(detected);
    }
    setDataError(null);
  };

  const handleVerifyBankAccount = async () => {
    if (!/^\d{10}$/.test(accountNumber)) {
      setBankHint('Enter your exact 10-digit account number first.');
      return;
    }
    setVerifyingBank(true);
    setBankHint(null);
    try {
      const resp = await apiFetch('/api/telecom/verify-bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bankCode, accountNumber }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        accountName?: string;
        error?: string;
        configured?: boolean;
      };
      if (!resp.ok) {
        setBankHint(
          json.error || 'Could not look up the account name. Please type it manually below.',
        );
        return;
      }
      if (json.accountName) {
        setAccountName(json.accountName);
        setBankHint(`Verified: ${json.accountName}`);
      }
    } catch {
      setBankHint('Could not reach bank lookup service. Please enter your account name manually.');
    } finally {
      setVerifyingBank(false);
    }
  };

  const handleSubmitExchange = async (e: React.FormEvent) => {
    e.preventDefault();
    setExError(null);
    setLastExchangeReceipt(null);

    if (numericAmount < 100 || numericAmount > 500_000) {
      setExError('Enter an exchange amount between ₦100 and ₦500,000.');
      return;
    }
    if (exMethod === 'recharge_pin' && rawPins.replace(/\D/g, '').length < 10) {
      setExError('Enter at least one valid recharge card PIN (10 or more digits).');
      return;
    }
    if (exMethod === 'airtime_transfer' && !isValidNigerianPhone(senderPhone)) {
      setExError('Enter the valid 11-digit Nigerian phone number you will transfer from.');
      return;
    }
    if (!/^\d{10}$/.test(accountNumber)) {
      setExError('Account number must be exactly 10 digits.');
      return;
    }
    if (accountName.trim().length < 2) {
      setExError('Enter the bank account name so payout goes to the right person.');
      return;
    }

    setExSubmitting(true);
    try {
      const resp = await apiFetch('/api/telecom/airtime-to-cash/prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          network: exNetwork,
          exchangeMethod: exMethod,
          amountNgn: numericAmount,
          rawPins,
          senderPhone,
          bankCode,
          accountNumber,
          accountName: accountName.trim(),
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        order?: Omit<AirtimeToCashOrder, 'id' | 'ownerId' | 'status' | 'adminNote' | 'createdAt' | 'updatedAt'>;
      };
      if (!resp.ok || !json.order) {
        throw new Error(json.error || 'Could not submit exchange request.');
      }

      const payload: Omit<AirtimeToCashOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
        ...json.order,
        status: 'pending',
        adminNote: '',
      };

      const savedId = await onCreateAirtimeOrder(payload);

      try {
        window.localStorage.setItem(
          LAST_BANK_STORAGE_KEY,
          JSON.stringify({ bankCode, accountNumber, accountName: accountName.trim() }),
        );
      } catch {
        // Non-fatal
      }

      setLastExchangeReceipt({
        ...payload,
        id: savedId,
        ownerId: '',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      setRawPins('');
    } catch (err) {
      setExError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setExSubmitting(false);
    }
  };

  const handleSubmitDataOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setDataError(null);
    setLastDataReceipt(null);

    if (!isValidNigerianPhone(recipientPhone)) {
      setDataError('Enter a valid 11-digit Nigerian phone number (e.g. 08031234567).');
      return;
    }

    const normPhone = normalizeNigerianPhone(recipientPhone);
    setDataSubmitting(true);
    try {
      const resp = await apiFetch('/api/telecom/data/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: selectedPlan.id,
          recipientPhone: normPhone,
          network: dataNetwork,
          customerEmail: userEmail || undefined,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        configured?: boolean;
        refCode?: string;
        priceNgn?: number;
        providerRef?: string;
        status?: DataOrderStatus;
        message?: string;
        error?: string;
      };
      if (!resp.ok || !json.refCode) {
        throw new Error(json.error || 'Could not process data order.');
      }

      const finalStatus: DataOrderStatus = json.configured
        ? json.status || 'processing'
        : 'pending_payment';

      const orderPayload: Omit<DataOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
        refCode: json.refCode,
        network: dataNetwork,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        dataSize: selectedPlan.sizeLabel,
        validity: selectedPlan.validity,
        priceNgn: json.priceNgn ?? selectedPlan.priceNgn,
        recipientPhone: normPhone,
        paymentMethod: readiness?.paystackConfigured ? 'paystack' : 'whatsapp',
        providerRef: json.providerRef || '',
        status: finalStatus,
      };

      const savedId = await onCreateDataOrder(orderPayload);

      setLastDataReceipt({
        order: {
          ...orderPayload,
          id: savedId,
          ownerId: '',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        note: json.message || 'Order saved successfully.',
      });
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Could not complete data request.');
    } finally {
      setDataSubmitting(false);
    }
  };

  const handlePayWithPaystack = async (order: DataOrder) => {
    setInitializingPaystack(true);
    setDataError(null);
    try {
      const resp = await apiFetch('/api/integrations/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail || RUFFNECK_BRAND.email,
          amountNgn: order.priceNgn,
          referenceLabel: `${order.refCode} · ${order.planName} (${order.recipientPhone})`,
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
            'Paystack checkout is not configured yet. Add PAYSTACK_SECRET_KEY in Settings → Secrets or confirm via WhatsApp.',
        );
      }
      if (json.reference) {
        await onUpdateDataOrder(order.id, { providerRef: json.reference, status: 'processing' });
      }
      setLastDataReceipt((prev) =>
        prev ? { ...prev, paystackUrl: json.authorizationUrl } : prev,
      );
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Could not open Paystack checkout.');
    } finally {
      setInitializingPaystack(false);
    }
  };

  const handleExportOrdersCsv = () => {
    const rows: string[][] = [];
    for (const o of airtimeOrders) {
      rows.push([
        'Airtime-to-Cash',
        o.refCode,
        NETWORK_BY_ID[o.network]?.shortName || o.network,
        `${o.exchangeMethod === 'recharge_pin' ? 'PIN' : 'Transfer'} (${o.maskedPins || o.senderPhone})`,
        String(o.amountNgn),
        `${o.feePercent}% (${formatNgn(o.feeAmountNgn)})`,
        String(o.payoutAmountNgn),
        `${o.bankName} · ${o.accountNumber} (${o.accountName})`,
        o.status,
      ]);
    }
    for (const d of dataOrders) {
      rows.push([
        'Data Bundle',
        d.refCode,
        NETWORK_BY_ID[d.network]?.shortName || d.network,
        `${d.planName} (${d.validity})`,
        String(d.priceNgn),
        '-',
        String(d.priceNgn),
        d.recipientPhone,
        d.status,
      ]);
    }
    downloadCsv(
      `ruffneck-telecom-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Type', 'Reference', 'Network', 'Details', 'Face/Order NGN', 'Cut-Off Fee', 'Net/Price NGN', 'Account / Phone', 'Status'],
      rows,
    );
  };

  const buildExchangeWhatsAppHref = (order: AirtimeToCashOrder) => {
    const lines = [
      `Hello RuffNeck Entertainment,`,
      `I just submitted an Airtime-to-Cash exchange:`,
      `Ref: ${order.refCode}`,
      `Network: ${NETWORK_BY_ID[order.network].name}`,
      `Method: ${order.exchangeMethod === 'recharge_pin' ? 'Recharge Card PIN' : 'Airtime Transfer'}`,
      `Amount: ${formatNgn(order.amountNgn)}`,
      `Fee Cut-Off: ${order.feePercent}% (-${formatNgn(order.feeAmountNgn)})`,
      `Expected Bank Payout: ${formatNgn(order.payoutAmountNgn)}`,
      `Bank: ${order.bankName}`,
      `Account: ${order.accountNumber} (${order.accountName})`,
      order.exchangeMethod === 'recharge_pin'
        ? `PIN ref: ${order.maskedPins} (I will send the card details/photo here for verification)`
        : `Sender Phone: ${order.senderPhone}`,
    ];
    return `https://wa.me/${WHATSAPP_DIGITS}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const buildDataWhatsAppHref = (order: DataOrder) => {
    const lines = [
      `Hello RuffNeck Entertainment,`,
      `I want to complete my Nigerian Data Order:`,
      `Ref: ${order.refCode}`,
      `Network: ${NETWORK_BY_ID[order.network].name}`,
      `Plan: ${order.planName} (${order.validity})`,
      `Amount: ${formatNgn(order.priceNgn)}`,
      `Phone Number: ${order.recipientPhone}`,
    ];
    return `https://wa.me/${WHATSAPP_DIGITS}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  return (
    <div className="space-y-6">
      {/* Executive Dark Hero Header */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1220] via-[#101E38] to-[#0E2A47] p-6 sm:p-7 text-white border border-slate-800/70">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#38BDF8] mb-2">
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Nigeria Instant Exchange &amp; VTU</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Recharge Card to Cash &amp; Data Hub
            </h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Convert MTN, Airtel, Glo &amp; 9mobile recharge cards or airtime straight to any
              Nigerian bank account with clear tiered % cut-offs — and buy affordable SME &amp;
              monthly data plans in seconds.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-400">Cash Out Value</div>
              <div className="text-lg font-bold tabular-nums text-emerald-300 mt-0.5">
                {formatNgn(totalExchangedNgn)}
              </div>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-400">Data Orders</div>
              <div className="text-lg font-bold tabular-nums text-sky-300 mt-0.5">
                {dataOrders.length}
              </div>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-400">In Progress</div>
              <div className="text-lg font-bold tabular-nums text-amber-300 mt-0.5">
                {pendingCount}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Simple 3-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-[#E4E8F0] shadow-xs">
          {[
            { id: 'exchange' as TelecomSubTab, label: 'Recharge Card → Cash', icon: ArrowRightLeft },
            { id: 'data' as TelecomSubTab, label: 'Buy Data (MTN · Airtel · Glo)', icon: Wifi },
            {
              id: 'history' as TelecomSubTab,
              label: `Orders (${airtimeOrders.length + dataOrders.length})`,
              icon: History,
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-[13px] font-semibold rounded-lg transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Network Quick Badges */}
        <div className="hidden sm:flex items-center gap-2">
          {NIGERIAN_NETWORKS.filter((n) => n.featured).map((n) => (
            <span
              key={n.id}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${n.badgeBg} ${n.badgeText}`}
            >
              {n.shortName}
            </span>
          ))}
        </div>
      </div>

      {/* TAB 1: RECHARGE CARD -> CASH */}
      {subTab === 'exchange' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Form Column */}
          <form onSubmit={handleSubmitExchange} className="lg:col-span-7 space-y-5">
            {/* Step 1: Select Network */}
            <div className="surface-card p-5 space-y-3.5">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">Select Nigerian Network</h3>
                  <p className="text-xs text-[#64748B]">
                    Choose the recharge card or airtime network you want to exchange.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {NIGERIAN_NETWORKS.map((net) => {
                  const active = exNetwork === net.id;
                  const sampleQuote = calculateAirtimeCashQuote(net.id, numericAmount || 5000);
                  return (
                    <button
                      key={net.id}
                      type="button"
                      onClick={() => {
                        setExNetwork(net.id);
                        setExError(null);
                      }}
                      className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                        active
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 shadow-sm'
                          : 'border-[#E4E8F0] bg-white hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: net.accentHex }}
                        />
                        <span className="text-[11px] font-semibold text-[#15803D] tabular-nums">
                          Get {sampleQuote.payoutPercent}%
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#0F172A]">{net.shortName}</div>
                      <div className="text-[11px] text-[#64748B] mt-0.5 leading-tight">
                        {sampleQuote.feePercent}% cut-off
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Amount & Method */}
            <div className="surface-card p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center">
                  2
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    Amount &amp; Recharge Card Details
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Higher amounts automatically unlock a lower % cut-off fee.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setExAmountInput(String(amt))}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Amount to Exchange (₦)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={500000}
                    step={50}
                    value={exAmountInput}
                    onChange={(e) => setExAmountInput(e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full px-3.5 py-2.5 text-sm font-semibold tabular-nums rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                  <p className="text-[11px] text-[#64748B] mt-1">Min ₦100 · Max ₦500,000</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    How are you sending it?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setExMethod('recharge_pin')}
                      className={`px-2.5 py-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                        exMethod === 'recharge_pin'
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      Card PIN
                    </button>
                    <button
                      type="button"
                      onClick={() => setExMethod('airtime_transfer')}
                      className={`px-2.5 py-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                        exMethod === 'airtime_transfer'
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      Share &amp; Sell
                    </button>
                  </div>
                </div>
              </div>

              {exMethod === 'recharge_pin' ? (
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Recharge Card PIN(s)
                  </label>
                  <textarea
                    rows={3}
                    value={rawPins}
                    onChange={(e) => setRawPins(e.target.value)}
                    placeholder="Enter one PIN per line (e.g. 1234-5678-9012-3456)"
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#475569]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
                    <span>
                      For your protection, only the last 4 digits are saved in order history. Share
                      full PIN/card photo directly when verifying on WhatsApp.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E8F0] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#0F172A]">
                        {activeNetInfo.name} Share &amp; Sell Code
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        Dial this USSD code on your phone to transfer airtime.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('ussd', activeNetInfo.transferUssd)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                    >
                      {copiedKey === 'ussd' ? (
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{activeNetInfo.transferUssd}</span>
                    </button>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Phone Number Sending Airtime
                    </label>
                    <input
                      type="tel"
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="e.g. 0803 123 4567"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Bank Payout Details */}
            <div className="surface-card p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center">
                  3
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    Your Nigerian Bank Account
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Where should we send the cash? Saved securely on this device for next time.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Select Bank
                  </label>
                  <select
                    value={bankCode}
                    onChange={(e) => {
                      setBankCode(e.target.value);
                      setBankHint(null);
                    }}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  >
                    {NIGERIAN_BANKS.map((bank) => (
                      <option key={bank.code} value={bank.code}>
                        {bank.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    10-Digit Account Number
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      value={accountNumber}
                      onChange={(e) => {
                        setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10));
                        setBankHint(null);
                      }}
                      placeholder="0123456789"
                      className="flex-1 px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyBankAccount}
                      disabled={verifyingBank || accountNumber.length !== 10}
                      className="px-3 py-2 text-xs font-semibold rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      {verifyingBank ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify'}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Account Holder Name
                </label>
                <div className="relative">
                  <Building2
                    className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="e.g. Zakariya Hassan"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>
                {bankHint && (
                  <p className="text-[11px] text-[#1D4ED8] mt-1.5 flex items-center gap-1">
                    <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{bankHint}</span>
                  </p>
                )}
              </div>

              {exError && (
                <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-xs font-medium text-[#B91C1C]">
                  {exError}
                </div>
              )}

              <button
                type="submit"
                disabled={exSubmitting}
                className="w-full btn-primary-modern py-3 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {exSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Calculating &amp; Creating Request…</span>
                  </>
                ) : (
                  <>
                    <ArrowRightLeft className="w-4 h-4" />
                    <span>
                      Exchange {formatNgn(liveQuote.amountNgn)} → Receive{' '}
                      {formatNgn(liveQuote.payoutAmountNgn)}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Right Live Quote & Rate Table Column */}
          <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
            {/* Receipt Confirmation */}
            {lastExchangeReceipt && (
              <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#10B981] p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#059669] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-[#065F46]">
                      Exchange Request Created!
                    </h4>
                    <p className="text-xs text-[#047857] mt-0.5">
                      Ref <span className="font-mono font-bold">{lastExchangeReceipt.refCode}</span>{' '}
                      is queued for verification &amp; bank payout.
                    </p>
                  </div>
                </div>
                <div className="rounded-xl bg-white p-3.5 border border-[#A7F3D0] text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Face Value</span>
                    <span className="font-semibold tabular-nums">
                      {formatNgn(lastExchangeReceipt.amountNgn)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Cut-Off ({lastExchangeReceipt.feePercent}%)</span>
                    <span className="font-semibold text-[#B91C1C] tabular-nums">
                      −{formatNgn(lastExchangeReceipt.feeAmountNgn)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-[#E4E8F0] text-sm">
                    <span className="font-bold text-[#0F172A]">Cash to Receive</span>
                    <span className="font-bold text-[#059669] tabular-nums">
                      {formatNgn(lastExchangeReceipt.payoutAmountNgn)}
                    </span>
                  </div>
                  <div className="pt-1 text-[11px] text-[#475569]">
                    To: <strong>{lastExchangeReceipt.bankName}</strong> ·{' '}
                    <span className="font-mono">{lastExchangeReceipt.accountNumber}</span> (
                    {lastExchangeReceipt.accountName})
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={buildExchangeWhatsAppHref(lastExchangeReceipt)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Verify on WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        'ex-ref',
                        `${lastExchangeReceipt.refCode} | ${NETWORK_BY_ID[lastExchangeReceipt.network].shortName} ${formatNgn(lastExchangeReceipt.amountNgn)} -> ${formatNgn(lastExchangeReceipt.payoutAmountNgn)} (${lastExchangeReceipt.bankName} ${lastExchangeReceipt.accountNumber})`,
                      )
                    }
                    className="px-3 py-2 rounded-xl bg-white border border-[#10B981] text-[#065F46] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'ex-ref' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === 'ex-ref' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Instant Breakdown Calculator */}
            <div className="rounded-2xl bg-[#0B1220] text-white p-5 sm:p-6 space-y-4 border border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    Instant Payout Summary
                  </div>
                  <div className="text-base font-bold mt-0.5 flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: activeNetInfo.accentHex }}
                    />
                    <span>{activeNetInfo.name}</span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-sky-500/20 text-sky-300 border border-sky-400/20">
                  {liveQuote.tierLabel} Tier
                </span>
              </div>

              <div className="rounded-xl bg-white/[0.06] border border-white/10 p-4 text-center">
                <div className="text-xs text-slate-400">You Receive in Your Bank Account</div>
                <div className="text-3xl sm:text-4xl font-extrabold text-emerald-300 tabular-nums mt-1">
                  {formatNgn(liveQuote.payoutAmountNgn)}
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  {liveQuote.payoutPercent}% of {formatNgn(liveQuote.amountNgn)}
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Recharge Card Amount</span>
                  <span className="font-semibold text-white tabular-nums">
                    {formatNgn(liveQuote.amountNgn)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>
                    % Cut-Off Fee ({liveQuote.tierLabel}: {liveQuote.tierRangeLabel})
                  </span>
                  <span className="font-semibold text-rose-300 tabular-nums">
                    −{liveQuote.feePercent}% ({formatNgn(liveQuote.feeAmountNgn)})
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Bank Transfer Fee</span>
                  <span className="font-semibold text-emerald-300">₦0 (Free)</span>
                </div>
              </div>
            </div>

            {/* Tiered Rate Schedule Table */}
            <div className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#0F172A]">
                  {activeNetInfo.shortName} % Cut-Off by Amount
                </h4>
                <Sparkles className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              </div>
              <div className="overflow-hidden rounded-xl border border-[#E4E8F0]">
                <table className="w-full text-xs">
                  <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E4E8F0]">
                    <tr>
                      <th className="py-2 px-3 text-left font-semibold">Amount Range</th>
                      <th className="py-2 px-2 text-right font-semibold">Fee %</th>
                      <th className="py-2 px-3 text-right font-semibold">You Get</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {AIRTIME_RATE_TIERS.map((tier) => {
                      const q = calculateAirtimeCashQuote(exNetwork, tier.minNgn);
                      const isCurrent = liveQuote.tierId === tier.id;
                      return (
                        <tr
                          key={tier.id}
                          className={isCurrent ? 'bg-[#EFF6FF] font-semibold' : 'bg-white'}
                        >
                          <td className="py-2 px-3 text-[#0F172A]">
                            <div>{tier.label}</div>
                            <div className="text-[10px] text-[#64748B] font-normal">
                              {tier.rangeLabel}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-right text-[#B91C1C] tabular-nums">
                            {q.feePercent}%
                          </td>
                          <td className="py-2 px-3 text-right text-[#15803D] tabular-nums">
                            {q.payoutPercent}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-[#64748B]">
                Rates are automatically calculated on the server when you submit so the payout
                quoted here always matches your order receipt.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BUY NIGERIAN DATA */}
      {subTab === 'data' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-5">
            {/* Step 1: Phone Number + Auto Network Detection */}
            <div className="surface-card p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center">
                    1
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Recipient Phone Number
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      We auto-detect MTN, Airtel, Glo, or 9mobile as you type.
                    </p>
                  </div>
                </div>
                {autoDetectedNet && (
                  <span
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold ${NETWORK_BY_ID[autoDetectedNet].badgeBg} ${NETWORK_BY_ID[autoDetectedNet].badgeText}`}
                  >
                    Detected: {NETWORK_BY_ID[autoDetectedNet].name}
                  </span>
                )}
              </div>

              <div className="relative">
                <Smartphone
                  className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="tel"
                  value={recipientPhone}
                  onChange={(e) => handleRecipientPhoneChange(e.target.value)}
                  placeholder="0803 123 4567"
                  className="w-full pl-10 pr-4 py-3 text-base font-semibold tabular-nums rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              {recentPhoneNumbers.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-[#64748B]">Recent:</span>
                  {recentPhoneNumbers.map((rec) => (
                    <button
                      key={rec.phone}
                      type="button"
                      onClick={() => {
                        setRecipientPhone(rec.phone);
                        setDataNetwork(rec.network);
                        setAutoDetectedNet(rec.network);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E4E8F0] hover:border-[#1D4ED8] text-xs font-medium text-[#0F172A] cursor-pointer"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: NETWORK_BY_ID[rec.network].accentHex }}
                      />
                      <span className="tabular-nums">{rec.phone}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Network Selector & Bundles */}
            <div className="surface-card p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    Choose Network &amp; Data Plan
                  </h3>
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Check balance:{' '}
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {NETWORK_BY_ID[dataNetwork].dataBalanceUssd}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {NIGERIAN_NETWORKS.map((net) => {
                  const active = dataNetwork === net.id;
                  return (
                    <button
                      key={net.id}
                      type="button"
                      onClick={() => setDataNetwork(net.id)}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 text-sm font-bold transition-all cursor-pointer ${
                        active
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#0F172A]'
                          : 'border-[#E4E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: net.accentHex }}
                      />
                      <span>{net.shortName}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'All Plans' },
                  { id: 'popular', label: 'Popular' },
                  { id: 'sme', label: 'SME / Corporate' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                  { id: 'mega', label: 'Mega' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setDataCategory(cat.id as typeof dataCategory)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      dataCategory === cat.id
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredDataPlans.map((plan) => {
                  const selected = selectedPlan.id === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                        selected
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]/70 shadow-sm'
                          : 'border-[#E4E8F0] bg-white hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="text-lg font-extrabold text-[#0F172A] tabular-nums">
                          {plan.sizeLabel}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F1F5F9] text-[#475569]">
                          {plan.categoryLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-1">{plan.validity}</div>
                      <div className="mt-3 text-base font-bold text-[#1D4ED8] tabular-nums">
                        {formatNgn(plan.priceNgn)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Checkout Card */}
          <form onSubmit={handleSubmitDataOrder} className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
            <div className="surface-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#0F172A]">Order Summary</h3>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E8F0] p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Network</span>
                  <span className="font-semibold text-[#0F172A]">
                    {NETWORK_BY_ID[selectedPlan.network].name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Data Bundle</span>
                  <span className="font-semibold text-[#0F172A]">{selectedPlan.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Validity</span>
                  <span className="font-semibold text-[#0F172A]">{selectedPlan.validity}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Recipient</span>
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {recipientPhone ? normalizeNigerianPhone(recipientPhone) : 'Not entered'}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#E4E8F0] flex justify-between items-baseline">
                  <span className="font-bold text-[#0F172A] text-sm">Total</span>
                  <span className="text-2xl font-extrabold text-[#1D4ED8] tabular-nums">
                    {formatNgn(selectedPlan.priceNgn)}
                  </span>
                </div>
              </div>

              {readiness && (
                <div className="text-[11px] text-[#64748B] flex items-center justify-between px-1">
                  <span>Auto-VTU (VTpass)</span>
                  <span
                    className={`font-semibold ${readiness.vtpassConfigured ? 'text-[#16A34A]' : 'text-[#B45309]'}`}
                  >
                    {readiness.vtpassConfigured ? 'Ready' : 'Manual / WhatsApp'}
                  </span>
                </div>
              )}

              {dataError && (
                <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs font-medium text-[#B91C1C]">
                  {dataError}
                </div>
              )}

              <button
                type="submit"
                disabled={dataSubmitting}
                className="w-full btn-primary-modern py-3 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {dataSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing Order…</span>
                  </>
                ) : (
                  <>
                    <Wifi className="w-4 h-4" />
                    <span>
                      Buy {selectedPlan.sizeLabel} ({formatNgn(selectedPlan.priceNgn)})
                    </span>
                  </>
                )}
              </button>
            </div>

            {lastDataReceipt && (
              <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#3B82F6] p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <div className="font-bold text-[#1E3A8A]">
                      {lastDataReceipt.order.status === 'delivered'
                        ? 'Data Delivered!'
                        : 'Data Order Saved!'}
                    </div>
                    <p className="text-[#1E40AF] mt-0.5">
                      Ref <span className="font-mono font-bold">{lastDataReceipt.order.refCode}</span>
                    </p>
                    <p className="text-[#334155] mt-1 leading-relaxed">{lastDataReceipt.note}</p>
                  </div>
                </div>

                {lastDataReceipt.paystackUrl && (
                  <a
                    href={lastDataReceipt.paystackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#0F172A] text-white text-xs font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Paystack Checkout</span>
                  </a>
                )}

                {lastDataReceipt.order.status !== 'delivered' && (
                  <div className="flex flex-col gap-2">
                    {readiness?.paystackConfigured && !lastDataReceipt.paystackUrl && (
                      <button
                        type="button"
                        onClick={() => handlePayWithPaystack(lastDataReceipt.order)}
                        disabled={initializingPaystack}
                        className="w-full py-2 px-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {initializingPaystack ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CreditCard className="w-3.5 h-3.5" />
                        )}
                        <span>Pay {formatNgn(lastDataReceipt.order.priceNgn)} via Paystack</span>
                      </button>
                    )}
                    <a
                      href={buildDataWhatsAppHref(lastDataReceipt.order)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2 px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Confirm &amp; Deliver on WhatsApp</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </form>
        </div>
      )}

      {/* TAB 3: UNIFIED ORDERS & PAYOUTS */}
      {subTab === 'history' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex gap-1.5">
              {[
                { id: 'all', label: `All (${airtimeOrders.length + dataOrders.length})` },
                { id: 'exchange', label: `Airtime-to-Cash (${airtimeOrders.length})` },
                { id: 'data', label: `Data (${dataOrders.length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistoryFilter(f.id as typeof historyFilter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    historyFilter === f.id
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-white border border-[#E4E8F0] text-[#475569] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportOrdersCsv}
              disabled={airtimeOrders.length === 0 && dataOrders.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          {(historyFilter === 'all' || historyFilter === 'exchange') && (
            <div className="surface-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E8F0] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Recharge Card → Cash Exchanges ({airtimeOrders.length})
                </h3>
              </div>
              {airtimeOrders.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64748B]">
                  No recharge card exchanges yet. Start one in the{' '}
                  <button
                    type="button"
                    onClick={() => setSubTab('exchange')}
                    className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                  >
                    Recharge Card → Cash
                  </button>{' '}
                  tab.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-xs">
                    <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E4E8F0]">
                      <tr>
                        <th className="py-2.5 px-4 text-left font-semibold">Ref / Date</th>
                        <th className="py-2.5 px-3 text-left font-semibold">Network / Method</th>
                        <th className="py-2.5 px-3 text-right font-semibold">Card</th>
                        <th className="py-2.5 px-3 text-right font-semibold">Cut-Off</th>
                        <th className="py-2.5 px-3 text-right font-semibold">Payout</th>
                        <th className="py-2.5 px-3 text-left font-semibold">Bank Account</th>
                        <th className="py-2.5 px-3 text-left font-semibold">Status</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {airtimeOrders.map((o) => {
                        const net = NETWORK_BY_ID[o.network];
                        return (
                          <tr key={o.id} className="hover:bg-[#F8FAFC]/60">
                            <td className="py-3 px-4">
                              <div className="font-mono font-semibold text-[#0F172A]">{o.refCode}</div>
                              <div className="text-[11px] text-[#64748B]">
                                {formatDateTime(o.createdAt)}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-semibold ${net.badgeBg} ${net.badgeText}`}
                              >
                                {net.shortName}
                              </span>
                              <div className="text-[11px] text-[#64748B] mt-0.5">
                                {o.exchangeMethod === 'recharge_pin'
                                  ? `PIN: ${o.maskedPins || '—'}`
                                  : `From: ${o.senderPhone}`}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-semibold tabular-nums text-[#0F172A]">
                              {formatNgn(o.amountNgn)}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-[#B91C1C]">
                              −{o.feePercent}%
                            </td>
                            <td className="py-3 px-3 text-right font-bold tabular-nums text-[#15803D]">
                              {formatNgn(o.payoutAmountNgn)}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-medium text-[#0F172A]">{o.bankName}</div>
                              <div className="text-[11px] text-[#64748B] font-mono">
                                {o.accountNumber} · {o.accountName}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <select
                                value={o.status}
                                onChange={(e) =>
                                  void onUpdateAirtimeOrder(o.id, {
                                    status: e.target.value as AirtimeOrderStatus,
                                  })
                                }
                                aria-label={`Status for ${o.refCode}`}
                                className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${statusPillClasses(o.status)}`}
                              >
                                <option value="pending">Pending</option>
                                <option value="verifying">Verifying</option>
                                <option value="paid">Paid</option>
                                <option value="rejected">Rejected</option>
                              </select>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <a
                                  href={buildExchangeWhatsAppHref(o)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Open in WhatsApp"
                                  className="p-1.5 rounded-lg text-[#16A34A] hover:bg-[#DCFCE7]"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => void onDeleteAirtimeOrder(o.id)}
                                  title="Delete order"
                                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {(historyFilter === 'all' || historyFilter === 'data') && (
            <div className="surface-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E8F0]">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Data Bundle Purchases ({dataOrders.length})
                </h3>
              </div>
              {dataOrders.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64748B]">
                  No data orders yet. Pick an MTN, Airtel, or Glo bundle in{' '}
                  <button
                    type="button"
                    onClick={() => setSubTab('data')}
                    className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                  >
                    Buy Data
                  </button>
                  .
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-xs">
                    <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E4E8F0]">
                      <tr>
                        <th className="py-2.5 px-4 text-left font-semibold">Ref / Date</th>
                        <th className="py-2.5 px-3 text-left font-semibold">Network</th>
                        <th className="py-2.5 px-3 text-left font-semibold">Plan</th>
                        <th className="py-2.5 px-3 text-left font-semibold">Recipient Phone</th>
                        <th className="py-2.5 px-3 text-right font-semibold">Price</th>
                        <th className="py-2.5 px-3 text-left font-semibold">Status</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {dataOrders.map((d) => {
                        const net = NETWORK_BY_ID[d.network];
                        return (
                          <tr key={d.id} className="hover:bg-[#F8FAFC]/60">
                            <td className="py-3 px-4">
                              <div className="font-mono font-semibold text-[#0F172A]">{d.refCode}</div>
                              <div className="text-[11px] text-[#64748B]">
                                {formatDateTime(d.createdAt)}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-semibold ${net.badgeBg} ${net.badgeText}`}
                              >
                                {net.shortName}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-semibold text-[#0F172A]">{d.planName}</div>
                              <div className="text-[11px] text-[#64748B]">{d.validity}</div>
                            </td>
                            <td className="py-3 px-3 font-mono text-[#0F172A]">{d.recipientPhone}</td>
                            <td className="py-3 px-3 text-right font-bold tabular-nums text-[#1D4ED8]">
                              {formatNgn(d.priceNgn)}
                            </td>
                            <td className="py-3 px-3">
                              <select
                                value={d.status}
                                onChange={(e) =>
                                  void onUpdateDataOrder(d.id, {
                                    status: e.target.value as DataOrderStatus,
                                  })
                                }
                                aria-label={`Status for ${d.refCode}`}
                                className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${statusPillClasses(d.status)}`}
                              >
                                <option value="pending_payment">Pending Payment</option>
                                <option value="processing">Processing</option>
                                <option value="delivered">Delivered</option>
                                <option value="failed">Failed</option>
                              </select>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <a
                                  href={buildDataWhatsAppHref(d)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Confirm via WhatsApp"
                                  className="p-1.5 rounded-lg text-[#16A34A] hover:bg-[#DCFCE7]"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => void onDeleteDataOrder(d.id)}
                                  title="Delete order"
                                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
