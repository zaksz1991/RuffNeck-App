import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Gamepad2,
  GraduationCap,
  Maximize2,
  MessageCircle,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CAREER_PRICING_PACKAGES,
  RUFFNECK_ASSETS,
  RUFFNECK_BRAND,
  RUFFNECK_ECOSYSTEM_PLATFORMS,
  RUFFNECK_FLYER_CATALOG,
} from '../brand';

interface LandingAuthProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

const FAQ_ITEMS = [
  {
    q: 'What services does RuffNeck Entertainment offer?',
    a: 'We deliver Customer Support & Virtual Assistance, IT & Computer Setup (on-site in Kano & remote), Physical Team Training, AI Automation & Literacy Training, Data Science & Business Intelligence, Web Development, Brand & Graphic Design, Digital Marketing, and ATS CV/Career Packages (₦5,000–₦25,000), plus Recharge Card-to-Cash & Nigerian Data Top-Up.',
  },
  {
    q: 'What is the RuffNeck Entertainment technology ecosystem?',
    a: 'Founded by Zakariya Hassan in Kano, Nigeria (CAC 3770977 · SMEDAN), we evolved from a music record label vision into 8 live platforms across Business & Commerce (Prospector, Exchange, Connect, Social Hub), EdTech (LMS), and 3D Gaming & Simulation (CALLORIA, Kano Run, Kano Keke).',
  },
  {
    q: 'How can I book a service, partner, or exchange airtime?',
    a: `Launch the workspace with Google sign-in, message WhatsApp ${RUFFNECK_BRAND.whatsappDisplay}, email ${RUFFNECK_BRAND.email}, or visit ${RUFFNECK_BRAND.websiteDisplay}.`,
  },
];

function getPlatformIcon(cat: string) {
  if (cat === 'Learning & Development') return GraduationCap;
  if (cat === 'Gaming & Simulation') return Gamepad2;
  return Briefcase;
}

export function LandingAuth({ onSignIn, signingIn, authError }: LandingAuthProps) {
  const [lightbox, setLightbox] = useState<{ url: string; title: string } | null>(null);

  const featuredFlyers = RUFFNECK_FLYER_CATALOG.slice(0, 9);

  return (
    <div className="min-h-screen bg-[#020B1C] text-white flex flex-col">
      {/* Sleek Translucent Brand Navbar */}
      <header className="w-full sticky top-0 z-30 border-b border-cyan-500/15 bg-[#020B1C]/88 backdrop-blur-md">
        <div className="max-w-[1240px] mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <a href="#top" className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <img
              src={RUFFNECK_ASSETS.logo}
              alt="RuffNeck Entertainment official logo"
              className="w-9 h-9 rounded-xl object-cover ring-1 ring-[#00B4FF]/45 shadow-[0_0_16px_-4px_rgba(0,180,255,0.6)]"
            />
            <span className="leading-tight">
              <span
                className="block text-[15px] font-bold tracking-tight text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                RuffNeck Entertainment
              </span>
              <span className="block text-[10px] font-mono text-[#38BDF8] uppercase tracking-wider">
                {RUFFNECK_BRAND.registration}
              </span>
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a href="#flyers" className="hover:text-white transition-colors whitespace-nowrap">
              Services &amp; Flyers
            </a>
            <a href="#career-pricing" className="hover:text-white transition-colors whitespace-nowrap">
              CV Pricing
            </a>
            <a href="#ecosystem" className="hover:text-white transition-colors whitespace-nowrap">
              Ecosystem (8)
            </a>
            <a href="#story" className="hover:text-white transition-colors whitespace-nowrap">
              Our Vision
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={RUFFNECK_BRAND.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#22C55E]" />
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {signingIn ? 'Signing in...' : 'Open Workspace'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Bold Official RuffNeck Hero */}
        <section className="relative overflow-hidden border-b border-cyan-500/15">
          <div
            className="pointer-events-none absolute -top-32 left-1/4 w-[540px] h-[540px] rounded-full bg-[#1D4ED8]/25 blur-[130px]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute top-16 right-[-80px] w-[440px] h-[440px] rounded-full bg-[#00B4FF]/20 blur-[120px]"
            aria-hidden="true"
          />

          <div className="relative max-w-[1240px] mx-auto px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#FACC15]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Innovating Today… Empowering Tomorrow.</span>
              </div>
              <h1
                className="text-4xl sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight leading-[1.07] text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                RuffNeck Entertainment — AI, Tech Support, Digital Solutions &amp; Ecosystem.
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-[60ch]">
                <strong className="text-white">{RUFFNECK_BRAND.motto}</strong> Customer Support &amp;
                Virtual Assistance, IT &amp; Physical Support, AI Automation &amp; Training, Data
                Science &amp; BI, Web Design, Career/CV Services, Nigerian Airtime-to-Cash &amp; Data
                Top-Up — plus 8 live platforms.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl btn-primary-modern cursor-pointer disabled:opacity-60"
                >
                  <span>{signingIn ? 'Connecting Google...' : 'Launch RuffNeck Entertainment App'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href={RUFFNECK_BRAND.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#020B1C] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Book on WhatsApp</span>
                </a>
              </div>

              {authError && (
                <p className="text-sm text-rose-400" role="alert">
                  {authError}
                </p>
              )}

              <p className="text-xs text-slate-400">
                Founder: {RUFFNECK_BRAND.founderName} · {RUFFNECK_BRAND.email} · {RUFFNECK_BRAND.whatsappDisplay} · Kano, Nigeria
              </p>
            </div>

            {/* Official RN Logo Showcase Card */}
            <div className="lg:col-span-5 flex flex-col items-center gap-4">
              <div className="relative rounded-3xl overflow-hidden border border-cyan-400/35 shadow-[0_24px_60px_-16px_rgba(0,180,255,0.45)] bg-[#020B1C] max-w-[360px] w-full">
                <img
                  src={RUFFNECK_ASSETS.logo}
                  alt="RuffNeck Entertainment official logo — AI, Digital Transformation, Business Solutions"
                  className="w-full h-auto block"
                />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-slate-300">
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10">
                  CAC 3770977
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10">
                  SMEDAN Certified
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10 inline-flex items-center gap-1">
                  <Smartphone className="w-3 h-3 text-[#FACC15]" />
                  <span>Airtime → Cash &amp; Data</span>
                </span>
              </div>
            </div>
          </div>

          {/* Official Wide Brand Banner Strip */}
          <div className="max-w-[1240px] mx-auto px-6 pb-12">
            <button
              type="button"
              onClick={() =>
                setLightbox({
                  url: RUFFNECK_ASSETS.wideBanner,
                  title: 'RuffNeck Entertainment — Practical AI, Digital Innovation, Business Growth',
                })
              }
              className="block w-full rounded-2xl overflow-hidden border border-cyan-400/25 shadow-2xl cursor-pointer group"
            >
              <img
                src={RUFFNECK_ASSETS.wideBanner}
                alt="RuffNeck Entertainment wide banner — Learn, Work, Create, Grow"
                className="w-full h-auto block group-hover:scale-[1.01] transition-transform duration-300"
              />
            </button>
          </div>
        </section>

        {/* Light Modern Catalog Sections */}
        <div className="bg-[#F3F5F9] text-[#0F172A]">
          <div className="max-w-[1240px] mx-auto px-6 py-16 space-y-16">
            {/* Official Service Flyers Action Grid */}
            <section id="flyers" className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[#1D4ED8] font-semibold">
                    Official Service Flyers · Click Any Flyer to Inspect
                  </p>
                  <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                    Our Services in Action
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  <span>Sign in to book all {RUFFNECK_FLYER_CATALOG.length} services inside the app</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {featuredFlyers.map((flyer) => (
                  <article
                    key={flyer.id}
                    className="surface-card-interactive overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => setLightbox({ url: flyer.flyerUrl, title: flyer.title })}
                        className="relative w-full aspect-square bg-[#020B1C] overflow-hidden cursor-pointer block group"
                      >
                        <img
                          src={flyer.flyerUrl}
                          alt={`${flyer.title} — RuffNeck Entertainment`}
                          loading="lazy"
                          className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#020B1C]/85 text-white text-[11px] font-semibold border border-white/15">
                          <Maximize2 className="w-3 h-3 text-[#38BDF8]" />
                          <span>View Flyer</span>
                        </span>
                      </button>
                      <div className="p-4 space-y-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#1D4ED8] font-semibold">
                          {flyer.category}
                        </span>
                        <h3 className="text-sm font-bold text-[#0F172A]">{flyer.title}</h3>
                        <p className="text-xs text-[#475569] leading-relaxed">{flyer.tagline}</p>
                      </div>
                    </div>
                    <div className="px-4 pb-4 flex gap-2">
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="flex-1 btn-primary-modern py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        {flyer.ctaLabel}
                      </button>
                      <a
                        href={`https://wa.me/${RUFFNECK_BRAND.whatsappNumber}?text=${encodeURIComponent(`Hello RuffNeck Entertainment, I'm interested in: ${flyer.title}`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-[#DCFCE7] hover:bg-[#BBF7D0] text-[#166534] text-xs font-semibold inline-flex items-center"
                        title="Chat on WhatsApp"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* Official Career & CV Pricing Section */}
            <section
              id="career-pricing"
              className="rounded-3xl bg-gradient-to-br from-[#020B1C] via-[#0B2046] to-[#061833] p-6 sm:p-8 text-white border border-cyan-500/20 space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-mono uppercase tracking-widest text-[#FACC15]">
                    Professional Career Services · Transparent Pricing
                  </p>
                  <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
                    Get Noticed. Get Hired.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      url: RUFFNECK_ASSETS.flyers.careerPricing,
                      title: 'Official Career Services Pricing Flyer',
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8] hover:text-white cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Open Official Pricing Flyer</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {CAREER_PRICING_PACKAGES.map((pkg) => (
                  <div
                    key={pkg.id}
                    className={`rounded-2xl p-5 flex flex-col justify-between gap-4 border ${
                      pkg.popular
                        ? 'bg-[#0C2C5E] border-[#FACC15] shadow-[0_0_24px_-8px_rgba(250,204,21,0.5)]'
                        : 'bg-white/[0.06] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-white">{pkg.name}</h3>
                        {pkg.popular && (
                          <span className="px-2 py-0.5 rounded bg-[#FACC15] text-[#020B1C] text-[10px] font-bold uppercase">
                            Most Popular
                          </span>
                        )}
                      </div>
                      <div className="text-3xl font-extrabold text-[#FACC15] tabular-nums mt-2">
                        {pkg.priceLabel}
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{pkg.summary}</p>
                      <ul className="mt-3 space-y-1.5 text-xs text-slate-200/90">
                        {pkg.deliverables.map((d) => (
                          <li key={d} className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <a
                      href={`https://wa.me/${RUFFNECK_BRAND.whatsappNumber}?text=${encodeURIComponent(`Hello RuffNeck Entertainment, I want to order: ${pkg.name} (${pkg.priceLabel})`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className={`w-full py-2.5 rounded-xl text-xs font-bold text-center transition-colors ${
                        pkg.popular
                          ? 'bg-[#FACC15] hover:bg-[#EAB308] text-[#020B1C]'
                          : 'bg-white/12 hover:bg-white/22 text-white'
                      }`}
                    >
                      Order Now
                    </a>
                  </div>
                ))}
              </div>
            </section>

            {/* From a Dream to a Digital Ecosystem Story & Vision Boards */}
            <section id="story" className="space-y-6">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[#1D4ED8] font-semibold">
                  Our Brand Story · Founder: {RUFFNECK_BRAND.founderName}
                </p>
                <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                  From a Dream to a Digital Ecosystem
                </h2>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      url: RUFFNECK_ASSETS.visionBoard,
                      title: 'RuffNeck Entertainment — An Idea That Became a Bigger Vision',
                    })
                  }
                  className="surface-card overflow-hidden cursor-pointer group block"
                >
                  <img
                    src={RUFFNECK_ASSETS.visionBoard}
                    alt="RuffNeck Entertainment — An Idea That Became a Bigger Vision"
                    loading="lazy"
                    className="w-full h-auto block group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      url: RUFFNECK_ASSETS.storyBanner,
                      title: 'RuffNeck Entertainment — Social Profile & Ecosystem Overview',
                    })
                  }
                  className="surface-card overflow-hidden cursor-pointer group block"
                >
                  <img
                    src={RUFFNECK_ASSETS.storyBanner}
                    alt="RuffNeck Entertainment — From a Dream to a Digital Ecosystem"
                    loading="lazy"
                    className="w-full h-auto block group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </button>
              </div>
            </section>

            {/* 8 Live Ecosystem Platforms */}
            <section id="ecosystem" className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[#1D4ED8] font-semibold">
                    Business · EdTech · 3D Gaming
                  </p>
                  <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                    8 Interconnected Platforms
                  </h2>
                </div>
                <span className="text-xs font-mono text-[#64748B]">
                  Building · Testing · Learning · Evolving
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {RUFFNECK_ECOSYSTEM_PLATFORMS.map((plat) => {
                  const Icon = getPlatformIcon(plat.category);
                  return (
                    <a
                      key={plat.id}
                      href={plat.liveUrl || RUFFNECK_BRAND.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="surface-card-interactive p-5 flex flex-col justify-between gap-4 group"
                    >
                      <div>
                        <div className="flex items-start justify-between">
                          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                            <Icon className="w-5 h-5" strokeWidth={1.75} />
                          </div>
                          <ArrowUpRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#1D4ED8]" />
                        </div>
                        <h3 className="mt-4 text-sm font-bold text-[#0F172A] group-hover:text-[#1D4ED8]">
                          {plat.name}
                        </h3>
                        <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                          {plat.description}
                        </p>
                      </div>
                      <p className="text-[11px] font-mono text-[#64748B]">{plat.category}</p>
                    </a>
                  );
                })}
              </div>
            </section>

            {/* FAQ */}
            <section id="faq" className="space-y-4">
              <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">
                Frequently Asked Questions
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {FAQ_ITEMS.map((item) => (
                  <article key={item.q} className="surface-card p-5 space-y-2">
                    <h3 className="text-sm font-bold text-[#0F172A]">{item.q}</h3>
                    <p className="text-xs text-[#475569] leading-relaxed">{item.a}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>

      <footer className="border-t border-cyan-500/15 bg-[#020B1C]">
        <div className="max-w-[1240px] mx-auto px-6 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <img
              src={RUFFNECK_ASSETS.logo}
              alt="RuffNeck Entertainment"
              className="w-8 h-8 rounded-lg object-cover ring-1 ring-cyan-400/35"
            />
            <span>
              <strong className="text-white">RuffNeck Entertainment</strong> · {RUFFNECK_BRAND.registration} · Founder: {RUFFNECK_BRAND.founderName}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a href="/privacy" className="hover:text-white">Privacy</a>
            <a href="/terms" className="hover:text-white">Terms</a>
            <a href="/sitemap.xml" className="hover:text-white">Sitemap</a>
            <a href={RUFFNECK_BRAND.socials.linkedin} target="_blank" rel="noreferrer" className="hover:text-white">LinkedIn</a>
            <a href={RUFFNECK_BRAND.socials.instagram} target="_blank" rel="noreferrer" className="hover:text-white">Instagram</a>
            <a href={RUFFNECK_BRAND.socials.x} target="_blank" rel="noreferrer" className="hover:text-white">X</a>
            <a href={RUFFNECK_BRAND.socials.facebook} target="_blank" rel="noreferrer" className="hover:text-white">Facebook</a>
          </div>
        </div>
      </footer>

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-[#020B1C]/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[#0B1220] rounded-2xl overflow-hidden border border-white/15 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
              <h4 className="text-sm font-semibold text-white truncate">{lightbox.title}</h4>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close flyer preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[82vh] overflow-auto flex items-center justify-center p-3 bg-[#020B1C]">
              <img
                src={lightbox.url}
                alt={lightbox.title}
                className="max-h-[78vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
