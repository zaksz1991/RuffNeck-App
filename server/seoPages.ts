import type { Request, Response } from 'express';
import {
  RUFFNECK_BRAND,
  RUFFNECK_ECOSYSTEM_PLATFORMS,
  RUFFNECK_SERVICE_CATALOG,
  type RuffNeckServiceItem,
} from '../src/brand.ts';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getBaseUrl(req: Request): string {
  const configured = process.env['APP_URL'];
  if (configured && configured.startsWith('http')) {
    return configured.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

// Explicit high-value SEO slugs mapped to service items
const SERVICE_BY_SLUG = new Map<string, { slug: string; item: RuffNeckServiceItem }>();
for (const item of RUFFNECK_SERVICE_CATALOG) {
  const slug =
    item.id === 'data-management'
      ? 'data-science-and-analysis'
      : item.id === 'business-intelligence'
        ? 'business-intelligence-dashboards'
        : item.id === 'ai-content'
          ? 'creative-services'
          : slugify(item.name);
  SERVICE_BY_SLUG.set(slug, { slug, item });
}

const PLATFORM_BY_SLUG = new Map<string, { slug: string; item: RuffNeckServiceItem }>();
for (const item of RUFFNECK_ECOSYSTEM_PLATFORMS) {
  const slug = slugify(item.name);
  PLATFORM_BY_SLUG.set(slug, { slug, item });
}

function renderShellHtml(params: {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  jsonLd: Record<string, unknown>;
  body: string;
}): string {
  const safeJsonLd = JSON.stringify(params.jsonLd).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title)}</title>
  <meta name="description" content="${escapeHtml(params.description)}" />
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
  <link rel="canonical" href="${escapeHtml(params.canonical)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${escapeHtml(RUFFNECK_BRAND.brandName)}" />
  <meta property="og:title" content="${escapeHtml(params.title)}" />
  <meta property="og:description" content="${escapeHtml(params.description)}" />
  <meta property="og:url" content="${escapeHtml(params.canonical)}" />
  <meta property="og:image" content="${escapeHtml(params.ogImage)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:site" content="@RuffNeckEnterta" />
  <meta name="twitter:title" content="${escapeHtml(params.title)}" />
  <meta name="twitter:description" content="${escapeHtml(params.description)}" />
  <meta name="twitter:image" content="${escapeHtml(params.ogImage)}" />
  <link rel="alternate" type="text/plain" href="/llms.txt" />
  <link rel="alternate" type="text/plain" href="/llms-full.txt" />
  <script type="application/ld+json">${safeJsonLd}</script>
  <style>
    *{box-sizing:border-box}
    body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F3F5F9;color:#0F172A;line-height:1.6}
    header{background:#0B1220;color:#fff;padding:16px 24px;border-bottom:1px solid rgba(255,255,255,.1)}
    header .wrap{max-width:1080px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
    header a{color:#CBD5E1;text-decoration:none;font-size:14px;font-weight:500}
    header a:hover{color:#fff}
    .brand{display:flex;align-items:center;gap:10px;color:#fff;font-weight:700;font-size:16px}
    .logo{width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#1D4ED8,#00B4D8);display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:800}
    .hero{background:linear-gradient(135deg,#0B1220 0%,#0F2447 55%,#0B4F71 100%);color:#fff;padding:56px 24px}
    .hero .wrap{max-width:1080px;margin:0 auto}
    .eyebrow{font-family:ui-monospace,monospace;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#38BDF8;margin:0 0 12px}
    h1{font-size:clamp(28px,4vw,44px);line-height:1.1;margin:0 0 16px;letter-spacing:-.02em}
    .lead{font-size:17px;color:#CBD5E1;max-width:66ch;margin:0 0 24px}
    .btn{display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:12px;background:linear-gradient(135deg,#1D4ED8,#0284C7);color:#fff;text-decoration:none;font-weight:600;font-size:14px;margin-right:10px;margin-bottom:8px}
    .btn-ghost{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2)}
    main{max-width:1080px;margin:0 auto;padding:40px 24px}
    .card{background:#fff;border:1px solid #E4E8F0;border-radius:16px;padding:24px;margin-bottom:20px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
    .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
    h2{font-size:20px;margin:0 0 12px;color:#0F172A}
    ul{padding-left:20px;margin:0}
    li{margin-bottom:8px;color:#334155}
    .chips{display:flex;flex-wrap:wrap;gap:8px}
    .chip{background:#EFF6FF;color:#1D4ED8;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:600;text-decoration:none}
    .muted{color:#64748B;font-size:13px}
    footer{background:#0B1220;color:#94A3B8;padding:24px;font-size:13px;margin-top:40px}
    footer .wrap{max-width:1080px;margin:0 auto;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}
    footer a{color:#CBD5E1;text-decoration:none;margin-right:14px}
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <a class="brand" href="/"><img src="/assets/aistudio/file_000000001eb071f498bf973904aedec2_c7b025f8.png" alt="RuffNeck Entertainment" style="width:32px;height:32px;border-radius:8px;object-fit:cover" /><span>RuffNeck Entertainment</span></a>
      <nav style="display:flex;gap:18px;flex-wrap:wrap">
        <a href="/services/data-science-and-analysis">Data Science</a>
        <a href="/services/business-intelligence-dashboards">Business Intelligence</a>
        <a href="/services/creative-services">Creative Services</a>
        <a href="/platforms/ruffneck-prospector">Platforms</a>
        <a href="/">Open RuffNeck Entertainment App</a>
      </nav>
    </div>
  </header>
  ${params.body}
  <footer>
    <div class="wrap">
      <span>${escapeHtml(RUFFNECK_BRAND.brandName)} · ${escapeHtml(RUFFNECK_BRAND.registration)} · Founder: ${escapeHtml(RUFFNECK_BRAND.founderName)}</span>
      <div>
        <a href="/privacy">Privacy Policy</a>
        <a href="/terms">Terms of Service</a>
        <a href="/sitemap.xml">Sitemap</a>
        <a href="/llms.txt">llms.txt</a>
      </div>
    </div>
  </footer>
</body>
</html>`;
}

export function renderServicePage(req: Request, res: Response): void {
  const entry = SERVICE_BY_SLUG.get(req.params['slug'] || '');
  if (!entry) {
    res.status(404).type('html').send('<h1>Service not found</h1><p><a href="/">Return to RuffNeck Entertainment App</a></p>');
    return;
  }
  const { slug, item } = entry;
  const baseUrl = getBaseUrl(req);
  const canonical = `${baseUrl}/services/${slug}`;
  const ogImage = `${baseUrl}/og-image.jpg`;
  const title = `${item.name} — ${RUFFNECK_BRAND.brandName}`.slice(0, 65);
  const description = item.description.slice(0, 158);

  const otherServices = RUFFNECK_SERVICE_CATALOG.filter((s) => s.id !== item.id).slice(0, 6);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        name: item.name,
        description: item.description,
        provider: {
          '@type': 'Organization',
          name: RUFFNECK_BRAND.brandName,
          url: RUFFNECK_BRAND.websiteUrl,
          founder: { '@type': 'Person', name: RUFFNECK_BRAND.founderName },
        },
        areaServed: ['Nigeria', 'Africa', 'Worldwide'],
        serviceType: item.category,
        url: canonical,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'RuffNeck Entertainment', item: `${baseUrl}/` },
          { '@type': 'ListItem', position: 2, name: item.name, item: canonical },
        ],
      },
    ],
  };

  const body = `
    <section class="hero">
      <div class="wrap">
        <p class="eyebrow">${escapeHtml(item.category)} · ${escapeHtml(RUFFNECK_BRAND.location)}</p>
        <h1>${escapeHtml(item.name)}</h1>
        <p class="lead">${escapeHtml(item.description)}</p>
        <a class="btn" href="${escapeHtml(RUFFNECK_BRAND.whatsappUrl)}" target="_blank" rel="noreferrer">Book on WhatsApp</a>
        <a class="btn btn-ghost" href="/">Launch in RuffNeck Entertainment App</a>
      </div>
    </section>
    <main>
      <div class="grid">
        <div class="card">
          <h2>Key Deliverables</h2>
          <ul>${item.deliverables.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>
        </div>
        <div class="card">
          <h2>Ideal For</h2>
          <p>${escapeHtml(item.idealAudience)}</p>
          <p class="muted"><strong>Goal:</strong> ${escapeHtml(item.defaultGoal)}</p>
          <p class="muted"><strong>Contact:</strong> ${escapeHtml(RUFFNECK_BRAND.email)} · ${escapeHtml(RUFFNECK_BRAND.whatsappDisplay)}</p>
        </div>
      </div>
      <div class="card">
        <h2>Explore Keywords &amp; Related Services</h2>
        <div class="chips" style="margin-bottom:16px">
          ${item.keywords.map((k) => `<span class="chip">${escapeHtml(k)}</span>`).join('')}
        </div>
        <div class="chips">
          ${otherServices
            .map((s) => {
              const sSlug =
                s.id === 'data-management'
                  ? 'data-science-and-analysis'
                  : s.id === 'business-intelligence'
                    ? 'business-intelligence-dashboards'
                    : s.id === 'ai-content'
                      ? 'creative-services'
                      : slugify(s.name);
              return `<a class="chip" href="/services/${escapeHtml(sSlug)}">${escapeHtml(s.name)}</a>`;
            })
            .join('')}
        </div>
      </div>
    </main>
  `;

  res.status(200).type('html').send(renderShellHtml({ title, description, canonical, ogImage, jsonLd, body }));
}

export function renderPlatformPage(req: Request, res: Response): void {
  const entry = PLATFORM_BY_SLUG.get(req.params['slug'] || '');
  if (!entry) {
    res.status(404).type('html').send('<h1>Platform not found</h1><p><a href="/">Return to RuffNeck Entertainment App</a></p>');
    return;
  }
  const { slug, item } = entry;
  const baseUrl = getBaseUrl(req);
  const canonical = `${baseUrl}/platforms/${slug}`;
  const ogImage = `${baseUrl}/og-image.jpg`;
  const title = `${item.name} — ${RUFFNECK_BRAND.brandName} Ecosystem`;
  const description = item.description.slice(0, 158);
  const schemaType = item.category === 'Gaming & Simulation' ? 'VideoGame' : 'SoftwareApplication';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': schemaType,
        name: item.name,
        description: item.description,
        url: item.liveUrl || canonical,
        author: { '@type': 'Organization', name: RUFFNECK_BRAND.brandName },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'RuffNeck Ecosystem', item: `${baseUrl}/` },
          { '@type': 'ListItem', position: 2, name: item.name, item: canonical },
        ],
      },
    ],
  };

  const peers = RUFFNECK_ECOSYSTEM_PLATFORMS.filter((p) => p.id !== item.id);
  const body = `
    <section class="hero">
      <div class="wrap">
        <p class="eyebrow">${escapeHtml(item.category)} · RuffNeck Ecosystem</p>
        <h1>${escapeHtml(item.name)}</h1>
        <p class="lead">${escapeHtml(item.description)}</p>
        ${item.liveUrl ? `<a class="btn" href="${escapeHtml(item.liveUrl)}" target="_blank" rel="noreferrer">${escapeHtml(item.ctaLabel)}</a>` : ''}
        <a class="btn btn-ghost" href="/">Open Inside RuffNeck Entertainment App</a>
      </div>
    </section>
    <main>
      <div class="grid">
        <div class="card">
          <h2>Platform Highlights</h2>
          <ul>${item.deliverables.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>
        </div>
        <div class="card">
          <h2>Built For</h2>
          <p>${escapeHtml(item.idealAudience)}</p>
          <p class="muted">Part of the 8-platform technology ecosystem founded by ${escapeHtml(RUFFNECK_BRAND.founderName)} in Kano, Nigeria.</p>
        </div>
      </div>
      <div class="card">
        <h2>Explore All 8 RuffNeck Platforms</h2>
        <div class="chips">
          ${peers.map((p) => `<a class="chip" href="/platforms/${escapeHtml(slugify(p.name))}">${escapeHtml(p.name)}</a>`).join('')}
        </div>
      </div>
    </main>
  `;

  res.status(200).type('html').send(renderShellHtml({ title, description, canonical, ogImage, jsonLd, body }));
}

export function renderPrivacyPage(req: Request, res: Response): void {
  const baseUrl = getBaseUrl(req);
  const body = `
    <section class="hero"><div class="wrap">
      <p class="eyebrow">Legal &amp; Trust</p>
      <h1>Privacy Policy</h1>
      <p class="lead">How ${escapeHtml(RUFFNECK_BRAND.brandName)} handles workspace data, connected social accounts, and client records.</p>
    </div></section>
    <main>
      <div class="card"><h2>1. Data We Collect</h2><p>When you sign in with Google, we store your workspace profile, leads, campaigns, content drafts, saved BI dashboards, and project records strictly scoped to your authenticated user account inside Firebase Firestore.</p></div>
      <div class="card"><h2>2. OAuth &amp; Connected Accounts</h2><p>When you connect YouTube, LinkedIn, X, or Meta accounts, OAuth tokens are stored encrypted server-side solely to execute publishing actions you initiate or schedule. You can disconnect any provider anytime from Social Studio or Operations Hub.</p></div>
      <div class="card"><h2>3. Third-Party Services</h2><p>We never sell personal data. External services (Gemini AI, Google Search, Resend, WhatsApp Cloud API, Paystack) receive only the minimal payload required to fulfill your explicit action.</p></div>
      <div class="card"><h2>4. Contact &amp; Deletion Requests</h2><p>For data export or deletion requests, email <strong>${escapeHtml(RUFFNECK_BRAND.email)}</strong> or message WhatsApp ${escapeHtml(RUFFNECK_BRAND.whatsappDisplay)}.</p></div>
    </main>
  `;
  res.status(200).type('html').send(
    renderShellHtml({
      title: `Privacy Policy — ${RUFFNECK_BRAND.brandName}`,
      description: `Privacy policy for RuffNeck Entertainment App and RuffNeck Entertainment technology ecosystem platforms.`,
      canonical: `${baseUrl}/privacy`,
      ogImage: `${baseUrl}/og-image.jpg`,
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Privacy Policy' },
      body,
    }),
  );
}

export function renderTermsPage(req: Request, res: Response): void {
  const baseUrl = getBaseUrl(req);
  const body = `
    <section class="hero"><div class="wrap">
      <p class="eyebrow">Legal &amp; Trust</p>
      <h1>Terms of Service</h1>
      <p class="lead">Terms governing use of RuffNeck Entertainment App and ${escapeHtml(RUFFNECK_BRAND.brandName)} digital services.</p>
    </div></section>
    <main>
      <div class="card"><h2>1. Authorized Use</h2><p>You agree to use outreach, social automation, video clipping, and analytics features lawfully and in compliance with recipient privacy rights and connected platform terms (YouTube, LinkedIn, X, Meta).</p></div>
      <div class="card"><h2>2. Content &amp; Intellectual Property</h2><p>You retain rights to uploaded spreadsheets, videos, client deliverables, and generated outputs created inside your workspace. Ensure you hold rights to any source video or brand material uploaded for processing.</p></div>
      <div class="card"><h2>3. Service Availability</h2><p>Third-party APIs and social integrations require valid provider credentials and quotas. ${escapeHtml(RUFFNECK_BRAND.brandName)} does not guarantee uninterrupted third-party platform availability.</p></div>
      <div class="card"><h2>4. Governing Contact</h2><p>${escapeHtml(RUFFNECK_BRAND.brandName)} · ${escapeHtml(RUFFNECK_BRAND.registration)} · ${escapeHtml(RUFFNECK_BRAND.email)}</p></div>
    </main>
  `;
  res.status(200).type('html').send(
    renderShellHtml({
      title: `Terms of Service — ${RUFFNECK_BRAND.brandName}`,
      description: `Terms of service for RuffNeck Entertainment App and RuffNeck Entertainment.`,
      canonical: `${baseUrl}/terms`,
      ogImage: `${baseUrl}/og-image.jpg`,
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Terms of Service' },
      body,
    }),
  );
}

export function renderDynamicSitemap(req: Request, res: Response): void {
  const baseUrl = getBaseUrl(req);
  const today = new Date().toISOString().slice(0, 10);
  const urls: Array<{ loc: string; priority: string }> = [
    { loc: 'https://ruffneck-entertainment.vercel.app/', priority: '1.0' },
    { loc: `${baseUrl}/`, priority: '0.95' },
    { loc: `${baseUrl}/llms.txt`, priority: '0.85' },
    { loc: `${baseUrl}/llms-full.txt`, priority: '0.85' },
    { loc: `${baseUrl}/privacy`, priority: '0.4' },
    { loc: `${baseUrl}/terms`, priority: '0.4' },
  ];
  for (const slug of SERVICE_BY_SLUG.keys()) {
    urls.push({ loc: `${baseUrl}/services/${slug}`, priority: '0.9' });
  }
  for (const slug of PLATFORM_BY_SLUG.keys()) {
    urls.push({ loc: `${baseUrl}/platforms/${slug}`, priority: '0.85' });
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`;
  res.status(200).type('application/xml').send(xml);
}
