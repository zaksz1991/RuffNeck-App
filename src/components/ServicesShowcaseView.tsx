import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  MessageCircle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CAREER_PRICING_PACKAGES,
  RUFFNECK_ASSETS,
  RUFFNECK_BRAND,
  RUFFNECK_FLYER_CATALOG,
  type CareerPackage,
  type FlyerServiceCategory,
  type RuffNeckFlyerService,
} from '../brand';
import type { ServiceRequest, ServiceRequestStatus, WorkspaceTab } from '../types';
import { formatDateTime } from '../utils';

interface ServicesShowcaseViewProps {
  userEmail: string;
  defaultName: string;
  serviceRequests: ServiceRequest[];
  onCreateRequest: (
    data: Omit<ServiceRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string>;
  onUpdateRequest: (
    id: string,
    patch: Partial<Pick<ServiceRequest, 'status' | 'notes' | 'priceLabel'>>,
  ) => Promise<void>;
  onDeleteRequest: (id: string) => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

type HubSubTab = 'catalog' | 'bookings' | 'brandkit';

const CATEGORIES: Array<'All' | FlyerServiceCategory> = [
  'All',
  'Customer Support & VA',
  'IT & Physical Support',
  'AI, Data & Tech',
  'Career & CVs',
  'Design & Growth',
];

function escapeCsvCell(val: string): string {
  const safe = /^[=@+\-]/.test(val) ? `'${val}` : val;
  return `"${safe.replace(/"/g, '""')}"`;
}

function statusPillClasses(status: ServiceRequestStatus): string {
  switch (status) {
    case 'completed':
      return 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]';
    case 'in_progress':
      return 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]';
    case 'quoted':
      return 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]';
    case 'cancelled':
      return 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]';
    default:
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
  }
}

export function ServicesShowcaseView({
  userEmail,
  defaultName,
  serviceRequests,
  onCreateRequest,
  onUpdateRequest,
  onDeleteRequest,
  onNavigateTab,
}: ServicesShowcaseViewProps) {
  const [subTab, setSubTab] = useState<HubSubTab>('catalog');
  const [category, setCategory] = useState<'All' | FlyerServiceCategory>('All');
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Booking modal state
  const [bookingService, setBookingService] = useState<RuffNeckFlyerService | null>(null);
  const [packageName, setPackageName] = useState('');
  const [priceLabel, setPriceLabel] = useState('');
  const [clientName, setClientName] = useState(defaultName);
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState(userEmail);
  const [deliveryMode, setDeliveryMode] = useState('Remote');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<ServiceRequest | null>(null);

  const filteredFlyers = useMemo(() => {
    if (category === 'All') return RUFFNECK_FLYER_CATALOG;
    return RUFFNECK_FLYER_CATALOG.filter((f) => f.category === category);
  }, [category]);

  const brandGallery = useMemo(
    () => [
      { id: 'logo', title: 'Official RN Logo (Hexagon Emblem)', url: RUFFNECK_ASSETS.logo, aspect: 'aspect-square' },
      { id: 'wide-banner', title: 'Official Wide Brand Banner', url: RUFFNECK_ASSETS.wideBanner, aspect: 'aspect-[16/6]' },
      { id: 'story-banner', title: 'From a Dream to a Digital Ecosystem Banner', url: RUFFNECK_ASSETS.storyBanner, aspect: 'aspect-[16/10]' },
      { id: 'vision-board', title: 'Founder & Vision Overview Board', url: RUFFNECK_ASSETS.visionBoard, aspect: 'aspect-[16/10]' },
      ...RUFFNECK_FLYER_CATALOG.map((f) => ({
        id: f.id,
        title: f.title,
        url: f.flyerUrl,
        aspect: 'aspect-square',
      })),
    ],
    [],
  );

  const openBookingModal = (service: RuffNeckFlyerService, pkg?: CareerPackage) => {
    setBookingService(service);
    setPackageName(pkg ? pkg.name : service.title);
    setPriceLabel(pkg ? pkg.priceLabel : service.priceHint);
    setDeliveryMode(service.deliveryModes[0] || 'Remote');
    setClientName(defaultName || '');
    setClientEmail(userEmail || '');
    setNotes(pkg ? `Selected package: ${pkg.name} (${pkg.priceLabel}) — ${pkg.summary}` : '');
    setFormError(null);
    setConfirmedBooking(null);
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingService) return;
    setFormError(null);
    if (clientName.trim().length < 2) {
      setFormError('Please enter your name or company name.');
      return;
    }
    if (clientPhone.replace(/\D/g, '').length < 7) {
      setFormError('Please enter a valid phone / WhatsApp number.');
      return;
    }
    setSubmitting(true);
    try {
      const refCode = `RNS-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const payload: Omit<ServiceRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
        refCode,
        serviceId: bookingService.id,
        serviceTitle: bookingService.title,
        packageName: packageName.trim() || bookingService.title,
        priceLabel: priceLabel.trim() || bookingService.priceHint,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        clientEmail: clientEmail.trim(),
        deliveryMode,
        notes: notes.trim(),
        status: 'new',
      };
      const id = await onCreateRequest(payload);
      setConfirmedBooking({
        ...payload,
        id,
        ownerId: '',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not submit service request.');
    } finally {
      setSubmitting(false);
    }
  };

  const buildWhatsAppHref = (req: ServiceRequest) => {
    const lines = [
      `Hello RuffNeck Entertainment,`,
      `I just booked a service request:`,
      `Ref: ${req.refCode}`,
      `Service: ${req.serviceTitle}`,
      req.packageName && req.packageName !== req.serviceTitle ? `Package: ${req.packageName}` : '',
      `Price / Scope: ${req.priceLabel}`,
      `Delivery: ${req.deliveryMode}`,
      `Client: ${req.clientName} (${req.clientPhone})`,
      req.notes ? `Notes: ${req.notes}` : '',
    ].filter(Boolean);
    return `https://wa.me/${RUFFNECK_BRAND.whatsappNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleExportCsv = () => {
    const headers = ['Ref', 'Service', 'Package', 'Price/Scope', 'Client', 'Phone', 'Email', 'Mode', 'Status', 'Notes'];
    const rows = serviceRequests.map((r) => [
      r.refCode,
      r.serviceTitle,
      r.packageName,
      r.priceLabel,
      r.clientName,
      r.clientPhone,
      r.clientEmail,
      r.deliveryMode,
      r.status,
      r.notes,
    ]);
    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((row) => row.map(escapeCsvCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ruffneck-service-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Official Branded Wide Banner Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-[#020B1C] border border-cyan-500/20 shadow-[0_18px_40px_-18px_rgba(2,11,28,0.6)]">
        <img
          src={RUFFNECK_ASSETS.wideBanner}
          alt="RuffNeck Entertainment — Practical AI, Digital Innovation, Business Growth"
          className="w-full h-40 sm:h-52 object-cover object-center opacity-90"
        />
        <div className="bg-gradient-to-r from-[#020B1C] via-[#061833] to-[#020B1C] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-cyan-500/20">
          <div className="flex items-center gap-3.5">
            <img
              src={RUFFNECK_ASSETS.logo}
              alt="RuffNeck Entertainment official logo"
              className="w-12 h-12 rounded-xl object-cover ring-2 ring-[#00B4FF]/40 shrink-0"
            />
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                Official RuffNeck Services &amp; Flyers Hub
              </h2>
              <p className="text-xs text-slate-300">
                {RUFFNECK_BRAND.registration} · Customer Support, Virtual Assistance, IT &amp; Physical Support, AI, Web, Design &amp; Career Services
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setLightboxImage({
                  url: RUFFNECK_ASSETS.visionBoard,
                  title: 'RuffNeck Entertainment — Company Vision & Ecosystem Overview',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Vision Board</span>
            </button>
            <a
              href={RUFFNECK_BRAND.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#020B1C]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp Desk</span>
            </a>
          </div>
        </div>
      </section>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-[#E4E8F0] shadow-xs">
          {[
            { id: 'catalog' as HubSubTab, label: `Services & Flyers (${RUFFNECK_FLYER_CATALOG.length})`, icon: Sparkles },
            { id: 'bookings' as HubSubTab, label: `My Bookings (${serviceRequests.length})`, icon: Layers },
            { id: 'brandkit' as HubSubTab, label: `Official Brand Kit (${brandGallery.length})`, icon: ImageIcon },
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
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: SERVICES & FLYERS */}
      {subTab === 'catalog' && (
        <div className="space-y-6">
          {/* Official Career Services Transparent Pricing Strip */}
          <section className="rounded-2xl bg-gradient-to-br from-[#020B1C] via-[#0B2046] to-[#061833] p-5 sm:p-6 text-white border border-cyan-500/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#FACC15]">
                  Official Pricing · Fast Delivery · 1 Revision Included
                </p>
                <h3 className="text-lg font-bold mt-0.5">
                  Professional Career &amp; ATS CV Packages
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  setLightboxImage({
                    url: RUFFNECK_ASSETS.flyers.careerPricing,
                    title: 'Professional Career Services — Official Pricing Flyer',
                  })
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8] hover:text-white cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>View Pricing Flyer</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {CAREER_PRICING_PACKAGES.map((pkg) => {
                const parentSvc =
                  RUFFNECK_FLYER_CATALOG.find((s) => s.id === 'career-cv-packages') ||
                  RUFFNECK_FLYER_CATALOG[0];
                return (
                  <div
                    key={pkg.id}
                    className={`rounded-xl p-4 flex flex-col justify-between gap-3 border transition-all ${
                      pkg.popular
                        ? 'bg-[#0C2C5E] border-[#FACC15] shadow-[0_0_24px_-8px_rgba(250,204,21,0.5)]'
                        : 'bg-white/[0.06] border-white/10 hover:border-cyan-400/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-200">{pkg.name}</span>
                        {pkg.popular && (
                          <span className="px-2 py-0.5 rounded bg-[#FACC15] text-[#020B1C] text-[10px] font-bold uppercase">
                            Popular
                          </span>
                        )}
                      </div>
                      <div className="text-2xl font-extrabold text-[#FACC15] tabular-nums mt-1.5">
                        {pkg.priceLabel}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-1">{pkg.summary}</p>
                      <ul className="mt-2.5 space-y-1 text-[11px] text-slate-200/90">
                        {pkg.deliverables.map((d) => (
                          <li key={d} className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3 h-3 text-[#38BDF8] shrink-0" />
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      type="button"
                      onClick={() => openBookingModal(parentSvc, pkg)}
                      className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        pkg.popular
                          ? 'bg-[#FACC15] hover:bg-[#EAB308] text-[#020B1C]'
                          : 'bg-white/12 hover:bg-white/22 text-white border border-white/15'
                      }`}
                    >
                      Order {pkg.priceLabel} Package
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Category Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0B1220] border-[#0B1220] text-white'
                      : 'bg-white border-[#E4E8F0] text-[#475569] hover:border-[#1D4ED8] hover:text-[#0F172A]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* All Flyers Action Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredFlyers.map((svc) => (
              <article
                key={svc.id}
                className="surface-card-interactive overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* Official Flyer Image */}
                  <button
                    type="button"
                    onClick={() => setLightboxImage({ url: svc.flyerUrl, title: svc.title })}
                    className="relative w-full aspect-square bg-[#020B1C] overflow-hidden group cursor-pointer block text-left"
                  >
                    <img
                      src={svc.flyerUrl}
                      alt={`${svc.title} — RuffNeck Entertainment official flyer`}
                      loading="lazy"
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#020B1C]/85 text-white text-[11px] font-semibold backdrop-blur-sm border border-white/15">
                      <Maximize2 className="w-3 h-3 text-[#38BDF8]" />
                      <span>Zoom Flyer</span>
                    </span>
                  </button>

                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#1D4ED8] font-semibold">
                          {svc.category}
                        </span>
                        <h3 className="text-[15px] font-bold text-[#0F172A] mt-0.5">{svc.title}</h3>
                        <p className="text-xs font-medium text-[#64748B]">{svc.tagline}</p>
                      </div>
                    </div>

                    <p className="text-xs text-[#475569] leading-relaxed">{svc.description}</p>

                    <div className="flex flex-wrap gap-1.5">
                      {svc.deliveryModes.map((m) => (
                        <span
                          key={m}
                          className="px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[#334155] text-[10px] font-semibold"
                        >
                          {m}
                        </span>
                      ))}
                    </div>

                    <ul className="space-y-1 pt-1">
                      {svc.features.slice(0, 5).map((feat) => (
                        <li key={feat} className="text-xs text-[#334155] flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-[#EEF2F7] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B]">Pricing</span>
                    <span className="font-bold text-[#0F172A]">{svc.priceHint}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openBookingModal(svc)}
                      className="flex-1 btn-primary-modern py-2 px-3 text-xs font-semibold rounded-xl cursor-pointer"
                    >
                      {svc.ctaLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab(svc.studioTab)}
                      title="Open matching automation studio"
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#1D4ED8] border border-[#CBD5E1] cursor-pointer whitespace-nowrap"
                    >
                      <span>Studio</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: MY BOOKINGS */}
      {subTab === 'bookings' && (
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E8F0] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Service Requests &amp; Client Bookings ({serviceRequests.length})
              </h3>
              <p className="text-xs text-[#64748B]">
                Every booking from your RuffNeck service flyers is saved live here.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={serviceRequests.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          {serviceRequests.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0F172A]">No bookings yet</p>
              <p className="text-xs text-[#64748B]">
                Click any flyer in{' '}
                <button
                  type="button"
                  onClick={() => setSubTab('catalog')}
                  className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                >
                  Services &amp; Flyers
                </button>{' '}
                to create your first client booking or career package order.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E4E8F0]">
                  <tr>
                    <th className="py-2.5 px-4 text-left font-semibold">Ref / Date</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Service / Package</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Client</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Price / Mode</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Status</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {serviceRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-[#F8FAFC]/60">
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-[#0F172A]">{req.refCode}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {formatDateTime(req.createdAt)}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#0F172A]">{req.serviceTitle}</div>
                        <div className="text-[11px] text-[#64748B]">{req.packageName}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[#0F172A]">{req.clientName}</div>
                        <div className="text-[11px] text-[#64748B] font-mono">{req.clientPhone}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#1D4ED8]">{req.priceLabel}</div>
                        <div className="text-[11px] text-[#64748B]">{req.deliveryMode}</div>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={req.status}
                          onChange={(e) =>
                            void onUpdateRequest(req.id, {
                              status: e.target.value as ServiceRequestStatus,
                            })
                          }
                          aria-label={`Status for ${req.refCode}`}
                          className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${statusPillClasses(req.status)}`}
                        >
                          <option value="new">New</option>
                          <option value="quoted">Quoted</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={buildWhatsAppHref(req)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open in WhatsApp"
                            className="p-1.5 rounded-lg text-[#16A34A] hover:bg-[#DCFCE7]"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => void onDeleteRequest(req.id)}
                            title="Delete booking"
                            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* TAB 3: OFFICIAL BRAND KIT GALLERY */}
      {subTab === 'brandkit' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {brandGallery.map((asset) => (
            <div key={asset.id} className="surface-card overflow-hidden flex flex-col">
              <button
                type="button"
                onClick={() => setLightboxImage({ url: asset.url, title: asset.title })}
                className={`${asset.aspect} w-full bg-[#020B1C] overflow-hidden cursor-pointer block`}
              >
                <img
                  src={asset.url}
                  alt={asset.title}
                  loading="lazy"
                  className="w-full h-full object-cover object-top hover:scale-[1.03] transition-transform duration-300"
                />
              </button>
              <div className="p-4 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0F172A] truncate">{asset.title}</span>
                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyText(asset.id, window.location.origin + asset.url)}
                    title="Copy asset URL"
                    className="p-1.5 rounded-lg text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    {copiedKey === asset.id ? (
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <a
                    href={asset.url}
                    download
                    title="Download PNG"
                    className="p-1.5 rounded-lg text-[#1D4ED8] hover:bg-[#EFF6FF]"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* HIGH-RES FLYER LIGHTBOX */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-[#020B1C]/88 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[#0B1220] rounded-2xl overflow-hidden border border-white/15 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
              <h4 className="text-sm font-semibold text-white truncate">{lightboxImage.title}</h4>
              <div className="inline-flex items-center gap-2 shrink-0">
                <a
                  href={lightboxImage.url}
                  download
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                <a
                  href={lightboxImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 text-white text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Close preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="max-h-[82vh] overflow-auto flex items-center justify-center bg-[#020B1C] p-3">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                className="max-h-[78vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* SERVICE BOOKING MODAL */}
      {bookingService && (
        <div
          className="fixed inset-0 z-50 bg-[#020B1C]/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setBookingService(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#020B1C] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={RUFFNECK_ASSETS.logo}
                  alt="RuffNeck Entertainment"
                  className="w-8 h-8 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <h4 className="text-sm font-bold truncate">{bookingService.title}</h4>
                  <p className="text-[11px] text-[#38BDF8] truncate">{priceLabel || bookingService.priceHint}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBookingService(null)}
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close booking form"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {confirmedBooking ? (
              <div className="p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#16A34A] shrink-0 mt-0.5" />
                  <div>
                    <h5 className="text-base font-bold text-[#0F172A]">Service Request Saved!</h5>
                    <p className="text-xs text-[#475569] mt-0.5">
                      Reference <span className="font-mono font-bold text-[#0F172A]">{confirmedBooking.refCode}</span> is live in your Bookings tracker.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <a
                    href={buildWhatsAppHref(confirmedBooking)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Send to WhatsApp Desk</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingService(null);
                      setSubTab('bookings');
                    }}
                    className="px-4 py-2.5 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    View Bookings
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} className="p-6 space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Your Name / Business</label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="e.g. Zakariya Hassan"
                      className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Phone / WhatsApp</label>
                    <input
                      type="tel"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="+234 803 380 7856"
                      className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Package / Scope</label>
                    <input
                      type="text"
                      value={packageName}
                      onChange={(e) => setPackageName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Preferred Mode</label>
                    <select
                      value={deliveryMode}
                      onChange={(e) => setDeliveryMode(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    >
                      {bookingService.deliveryModes.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">Details / Requirements</label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Share your goals, timeline, or preferred date..."
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>
                {formError && (
                  <p className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
                    {formError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full btn-primary-modern py-2.5 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Submitting Request…</span>
                    </>
                  ) : (
                    <span>Confirm Service Booking</span>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
