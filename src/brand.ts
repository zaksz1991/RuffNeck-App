import type { FlyerTheme, SocialPlatform } from './types';

export const RUFFNECK_BRAND = {
  brandName: 'RuffNeck Entertainment',
  founderName: 'Zakariya Hassan',
  founderRole: 'Founder & Lead Consultant',
  email: 'ruffneckhassan@gmail.com',
  whatsappDisplay: '+234 803 380 7856',
  whatsappNumber: '2348033807856',
  whatsappUrl: 'https://wa.me/2348033807856',
  websiteUrl: 'https://ruffneck-entertainment.vercel.app',
  websiteDisplay: 'ruffneck-entertainment.vercel.app',
  location: 'Kano, Nigeria · Serving Africa & Global',
  registration: 'CAC 3770977 · SMEDAN · Est. 2022',
  tagline: 'We are not just building a company. We are building a technology ecosystem.',
  motto: 'Entertain the masses. Educate the interested. Sell to the committed.',
  defaultPitch:
    'RuffNeck Entertainment is an integrated digital agency and technology ecosystem built from Kano, Nigeria — combining 12 agency services led by Data Science & Analysis, Business Intelligence, Creative Services, and AI Automation with 8 interconnected platforms spanning Business & Commerce, Learning & Development (EdTech), and 3D Gaming & Simulation. Entertain the masses. Educate the interested. Sell to the committed.',
  focusAreas: [
    'Data Science & Analytics',
    'Business Intelligence',
    'Creative Services',
    'Artificial Intelligence',
    'SaaS',
    'EdTech',
    'Digital Commerce',
    'Business Technology',
    'Digital Transformation',
    'Interactive Entertainment',
  ],
  ecosystemInterests: [
    'Startup mentorship & product validation',
    'Early adopters & customer feedback',
    'Strategic partnerships & collaborations',
    'Technical & business development opportunities',
    'Investors & ecosystem connections',
  ],
  officialHashtags:
    '#RuffNeckEntertainment #AfricanStartups #TechStartups #ArtificialIntelligence #SaaS #DigitalInnovation #StartupEcosystem #NigeriaTech',
  services: [
    'Data Science & Analysis',
    'Business Intelligence & KPI Dashboards',
    'Creative Services & AI Media',
    'CV & Career Services',
    'AI Solutions & Training',
    'Digital Marketing',
    'Design & Branding',
    'Website Development',
    'Virtual Assistance',
    'Data Management & Governance',
    'Business Consultation',
    'Operations & Logistics',
  ],
  socials: {
    linkedin: 'https://linkedin.com/company/ruffneck-entertainment',
    instagram: 'https://instagram.com/ruffneckentertainment',
    facebook: 'https://facebook.com/RuffNeckEntertainment',
    x: 'https://x.com/RuffNeckEnterta',
    tiktok: 'https://tiktok.com/@ruffneckentertainment',
    youtube: 'https://youtube.com/@RuffNeckEntertainment',
  },
} as const;

export type ServiceCategory =
  | 'Career'
  | 'AI & Media'
  | 'Growth'
  | 'Digital'
  | 'Operations'
  | 'Business & Commerce'
  | 'Learning & Development'
  | 'Gaming & Simulation';

export interface RuffNeckServiceItem {
  id: string;
  name: string;
  kind?: 'service' | 'platform';
  liveUrl?: string;
  category: ServiceCategory;
  shortTagline: string;
  description: string;
  deliverables: [string, string, string];
  keywords: string[];
  idealAudience: string;
  defaultGoal: string;
  buyerKeyword: string;
  adObjective: string;
  ebookTopic: string;
  wordTopic: string;
  pptTopic: string;
  speechTopic: string;
  videoTopic: string;
  recommendedTheme: FlyerTheme;
  recommendedPlatforms: SocialPlatform[];
  ctaLabel: string;
  samplePost: {
    headline: string;
    subheadline: string;
    points: [string, string, string];
    caption: string;
    hashtags: string;
  };
}

export const RUFFNECK_SERVICE_CATALOG: RuffNeckServiceItem[] = [
  {
    id: 'cv-career',
    name: 'CV & Career Services',
    category: 'Career',
    shortTagline: 'ATS-ready CVs, cover letters & LinkedIn upgrades.',
    description:
      'Executive and graduate CV rewrites, tailored cover letters, and LinkedIn profile positioning built to pass recruiter screening across Nigeria and global remote markets.',
    deliverables: [
      'ATS-optimized modern CV (Word + PDF)',
      'Role-targeted cover letter template',
      'LinkedIn headline & summary rewrite',
    ],
    keywords: ['CV rewrite', 'ATS resume', 'cover letter', 'LinkedIn optimization', 'job interview'],
    idealAudience: 'Graduates, job seekers, and mid-career professionals in Nigeria & remote global roles',
    defaultGoal: 'WhatsApp inquiries and CV rewrite bookings',
    buyerKeyword: 'CV',
    adObjective: 'WhatsApp leads for CV & LinkedIn revamps',
    ebookTopic: 'The Practical CV & Interview Playbook for Nigerian Professionals',
    wordTopic: 'Executive Career Positioning & ATS CV Audit Report',
    pptTopic: 'How to Build an Interview-Winning CV & LinkedIn Profile',
    speechTopic: 'Standing Out in Today’s Competitive Job Market',
    videoTopic: '3 CV Mistakes Costing You Job Interviews',
    recommendedTheme: 'ruffneck_navy',
    recommendedPlatforms: ['linkedin', 'instagram', 'facebook', 'x'],
    ctaLabel: 'Book Your CV Revamp',
    samplePost: {
      headline: 'Turn Your CV Into Interviews',
      subheadline: 'ATS-ready resumes, cover letters & LinkedIn upgrades delivered fast.',
      points: [
        'Clean modern layout recruiters read in 6 seconds',
        'Tailored to Nigerian & global remote job boards',
        'Direct WhatsApp review & fast turnaround',
      ],
      caption:
        'Tired of sending out applications with zero callbacks?\n\nAt RuffNeck Entertainment, we rewrite your CV into a crisp, ATS-ready document that highlights real impact so hiring managers call you back.\n\nSend "CV" on WhatsApp (+234 803 380 7856) or visit ruffneck-entertainment.vercel.app to get started today.',
      hashtags: '#CVWriting #CareerGrowth #JobSearchNigeria #LinkedInTips #RuffNeckEntertainment',
    },
  },
  {
    id: 'ai-solutions',
    name: 'AI Solutions & Training',
    category: 'AI & Media',
    shortTagline: 'Practical AI workflows, prompts & team training.',
    description:
      'Hands-on AI adoption workshops, custom workflow automation, and practical prompt systems that save teams hours every week without expensive enterprise software.',
    deliverables: [
      'Custom workflow & automation setup',
      'Live team or 1-on-1 AI training session',
      'Ready-to-use prompt & SOP playbook',
    ],
    keywords: ['AI training', 'workflow automation', 'ChatGPT business', 'prompt engineering', 'AI adoption'],
    idealAudience: 'SME founders, school leaders, teams, and ambitious professionals',
    defaultGoal: 'Book practical AI training workshops & consultations',
    buyerKeyword: 'AI training',
    adObjective: 'Workshop registrations and WhatsApp demos',
    ebookTopic: 'Practical AI for Nigerian SMEs: Save 10+ Hours Every Week',
    wordTopic: 'Business AI Readiness & Workflow Automation Proposal',
    pptTopic: 'AI Automation Roadmap for Modern Small Businesses',
    speechTopic: 'Practical AI: Turning Hype Into Daily Revenue and Productivity',
    videoTopic: '5 Free AI Workflows Every Business Should Automate Today',
    recommendedTheme: 'obsidian_gold',
    recommendedPlatforms: ['linkedin', 'youtube', 'x', 'facebook'],
    ctaLabel: 'Book AI Training',
    samplePost: {
      headline: 'Work 3x Faster With Practical AI',
      subheadline: 'Real business automation & hands-on training for teams and founders.',
      points: [
        'Automate emails, reports, proposals & content',
        'Zero coding or costly software required',
        'Step-by-step live guidance tailored to your work',
      ],
      caption:
        'You do not need a tech degree to automate your daily work.\n\nWe train founders, staff, and professionals on practical AI systems that cut hours of repetitive tasks into minutes.\n\nMessage +234 803 380 7856 on WhatsApp to book a team or 1-on-1 session.',
      hashtags: '#AITraining #PracticalAI #Productivity #NigeriaTech #RuffNeckEntertainment',
    },
  },
  {
    id: 'ai-content',
    name: 'Creative Services & AI Media',
    category: 'AI & Media',
    shortTagline: 'Commercial flyers, video editing, scripts, eBooks & campaigns.',
    description:
      'Full-spectrum creative production: high-converting social flyers, short promo reels, YouTube video clipping, motion storytelling, voiceover scripts, presentations, and commercial digital products built to convert attention into revenue.',
    deliverables: [
      'Branded flyers, carousels & short promo videos',
      'YouTube clipping, scripts & social captions',
      'Commercial eBooks, brochures & lead magnets',
    ],
    keywords: [
      'creative services',
      'creative agency',
      'promo video',
      'social flyer',
      'video editing',
      'content creation',
      'eBook design',
    ],
    idealAudience: 'Brands, founders, coaches, creators, startups, and enterprises globally',
    defaultGoal: 'Sell monthly creative services & content production retainers',
    buyerKeyword: 'creative services',
    adObjective: 'Direct inquiries for creative services & media packs',
    ebookTopic: 'Content That Sells: Creative Services, Flyers, Scripts & Short Videos',
    wordTopic: 'Monthly Creative Services & Content Production Brief',
    pptTopic: 'High-Converting Creative Strategy & Visual Storytelling Deck',
    speechTopic: 'Creating Commercial-Grade Creative Work on a Lean Budget',
    videoTopic: 'How One Flyer Turns Into a Full Week of Social Content',
    recommendedTheme: 'ruffneck_navy',
    recommendedPlatforms: ['instagram', 'tiktok', 'facebook', 'youtube'],
    ctaLabel: 'Book Creative Pack',
    samplePost: {
      headline: 'Commercial Creative Services That Sell',
      subheadline: 'Flyers, promo videos, scripts, YouTube clips & eBooks built for growth.',
      points: [
        'Commercial 1080px flyers & carousels for every platform',
        'Short promo MP4 videos ready for Reels, TikTok & Shorts',
        'Captions, ad hooks, scripts & hashtags done for you',
      ],
      caption:
        'Great offers stall online when the creative looks ordinary.\n\nRuffNeck Entertainment delivers commercial flyers, short promo videos, YouTube clips, and ready-to-post copy so your brand looks world-class on every feed.\n\nDM or WhatsApp +234 803 380 7856 to launch your creative campaign.',
      hashtags: '#CreativeServices #ContentCreation #PromoVideo #BrandVisuals #RuffNeckEntertainment',
    },
  },
  {
    id: 'digital-marketing',
    name: 'Digital Marketing',
    category: 'Growth',
    shortTagline: 'Paid ads, SEO, AEO & social growth systems.',
    description:
      'End-to-end customer acquisition combining Meta/Google/LinkedIn ads, local SEO, Answer Engine Optimization (AEO), and lead-generation funnels built for measurable inquiries.',
    deliverables: [
      'Ad copy, targeting & creative hooks',
      'SEO keywords, meta tags & content briefs',
      'AEO schema & AI search visibility pack',
    ],
    keywords: ['digital marketing', 'Meta ads', 'Google ads', 'SEO', 'lead generation'],
    idealAudience: 'SMEs, service providers, e-commerce sellers, and real estate/education brands',
    defaultGoal: 'Generate consistent WhatsApp leads and ad bookings',
    buyerKeyword: 'digital marketing',
    adObjective: 'Qualified buyer inquiries via ads & organic search',
    ebookTopic: 'Win Customers Online: Ads, SEO & WhatsApp Funnels for SMEs',
    wordTopic: '90-Day Digital Growth, SEO & Paid Acquisition Plan',
    pptTopic: 'Full-Funnel Digital Marketing & AI Search (AEO) Strategy',
    speechTopic: 'Getting Found on Google, Social Feeds, and AI Assistants',
    videoTopic: 'Why Most Small Business Ads Waste Money (And How to Fix It)',
    recommendedTheme: 'clean_cobalt',
    recommendedPlatforms: ['linkedin', 'facebook', 'instagram', 'x'],
    ctaLabel: 'Launch Growth Plan',
    samplePost: {
      headline: 'Turn Views Into Paying Clients',
      subheadline: 'Smart paid ads, local SEO & AI search visibility built for growth.',
      points: [
        'High-intent Meta & Google ad campaigns',
        'Local SEO rankings across Nigeria & beyond',
        'AEO setup so AI assistants recommend your brand',
      ],
      caption:
        'Posting randomly does not bring steady customers — a real system does.\n\nWe pair targeted ads with SEO and AI search visibility (AEO) so buyers find you right when they are ready to pay.\n\nWhatsApp +234 803 380 7856 for a quick growth audit.',
      hashtags: '#DigitalMarketing #SEONigeria #LeadGeneration #PaidAds #RuffNeckEntertainment',
    },
  },
  {
    id: 'design-branding',
    name: 'Design & Branding',
    category: 'AI & Media',
    shortTagline: 'Logos, brand kits, pitch decks & business flyers.',
    description:
      'Distinctive visual identities, color systems, typography, company profiles, and commercial marketing collateral that position your business as credible and trustworthy.',
    deliverables: [
      'Logo suite & cohesive brand style guide',
      'Business flyers, brochures & company profile',
      'Investor-ready presentation deck templates',
    ],
    keywords: ['logo design', 'brand identity', 'flyer design', 'company profile', 'pitch deck'],
    idealAudience: 'New startups, SMEs rebranding, NGOs, and event organizers',
    defaultGoal: 'Close logo, brand kit, and company profile projects',
    buyerKeyword: 'logo design',
    adObjective: 'WhatsApp bookings for branding & flyer packages',
    ebookTopic: 'Brand Trust Blueprint: How Visual Design Raises Your Prices',
    wordTopic: 'Brand Identity Guidelines & Visual Standards Manual',
    pptTopic: 'Brand Refresh & Corporate Identity Presentation',
    speechTopic: 'Why First Impressions Decide Who Wins the Contract',
    videoTopic: '4 Signs Your Business Needs a Brand Refresh',
    recommendedTheme: 'obsidian_gold',
    recommendedPlatforms: ['instagram', 'linkedin', 'facebook', 'x'],
    ctaLabel: 'Upgrade Your Brand',
    samplePost: {
      headline: 'Look Like the Market Leader',
      subheadline: 'Logos, brand kits, company profiles & flyers built for trust.',
      points: [
        'Distinctive logo & cohesive color system',
        'Crisp print & social marketing collateral',
        'Consistent branding that commands higher fees',
      ],
      caption:
        'Before a client reads your proposal, they judge your brand visuals.\n\nStand out with clean logos, cohesive brand guidelines, company profiles, and commercial flyers from RuffNeck Entertainment.\n\nStart your redesign on WhatsApp: +234 803 380 7856.',
      hashtags: '#BrandDesign #LogoDesignNigeria #GraphicDesign #CompanyProfile #RuffNeckEntertainment',
    },
  },
  {
    id: 'website-development',
    name: 'Website Development',
    category: 'Digital',
    shortTagline: 'Fast, mobile-ready websites & landing pages.',
    description:
      'Clean, responsive business websites, service portfolios, and conversion-focused landing pages engineered with built-in SEO, WhatsApp lead capture, and fast loading speeds.',
    deliverables: [
      'Mobile-responsive modern website or landing page',
      'Built-in SEO meta tags & WhatsApp CTA integration',
      'Deployment, SSL & easy update handover',
    ],
    keywords: ['website design', 'landing page', 'business website', 'web developer', 'portfolio site'],
    idealAudience: 'SMEs, consultants, clinics, logistics firms, schools, and creators',
    defaultGoal: 'Book website builds and landing page redesigns',
    buyerKeyword: 'website',
    adObjective: 'Direct consultations for business websites',
    ebookTopic: 'The Small Business Website Checklist That Turns Visitors Into Leads',
    wordTopic: 'Website Architecture, UX & SEO Launch Proposal',
    pptTopic: 'Modern Web Presence & Lead-Capture Funnel Pitch',
    speechTopic: 'Why Your Website Should Be Your Best 24/7 Salesperson',
    videoTopic: '5 Must-Have Sections Every Business Website Needs',
    recommendedTheme: 'clean_cobalt',
    recommendedPlatforms: ['linkedin', 'facebook', 'instagram', 'x'],
    ctaLabel: 'Build Your Website',
    samplePost: {
      headline: 'A Website That Wins Clients 24/7',
      subheadline: 'Fast, mobile-ready websites with built-in SEO & WhatsApp checkout.',
      points: [
        'Sharp design that loads fast on every phone',
        'Google-friendly SEO & AI-readable structure',
        'One-tap WhatsApp inquiry & booking buttons',
      ],
      caption:
        'A slow or missing website costs you customers every single day.\n\nWe design and launch fast, credible business websites and landing pages built to convert mobile visitors straight into WhatsApp inquiries.\n\nMessage +234 803 380 7856 to request a quote.',
      hashtags: '#WebsiteDevelopment #WebDesignNigeria #BusinessWebsite #SEO #RuffNeckEntertainment',
    },
  },
  {
    id: 'virtual-assistance',
    name: 'Virtual Assistance',
    category: 'Operations',
    shortTagline: 'Executive admin, inbox, research & client support.',
    description:
      'Reliable remote administrative support covering email handling, calendar coordination, document preparation, online research, CRM updates, and day-to-day follow-ups.',
    deliverables: [
      'Inbox, calendar & appointment management',
      'Document formatting, research & reporting',
      'CRM updates & customer follow-up workflows',
    ],
    keywords: ['virtual assistant', 'admin support', 'executive assistant', 'remote assistant', 'data entry'],
    idealAudience: 'Busy founders, executives, coaches, and remote international teams',
    defaultGoal: 'Retain monthly virtual assistance clients',
    buyerKeyword: 'virtual assistant',
    adObjective: 'Discovery calls for remote VA retainers',
    ebookTopic: 'Delegate & Scale: What to Hand Off to a Virtual Assistant First',
    wordTopic: 'Executive Virtual Assistance SOP & Retainer Proposal',
    pptTopic: 'Reclaiming 15 Hours a Week With Structured Remote Support',
    speechTopic: 'How Smart Delegation Unlocks Founder Growth',
    videoTopic: '7 Tasks You Should Delegate Immediately as a Founder',
    recommendedTheme: 'editorial_light',
    recommendedPlatforms: ['linkedin', 'x', 'facebook', 'instagram'],
    ctaLabel: 'Hire a VA Today',
    samplePost: {
      headline: 'Reclaim 15+ Hours Every Week',
      subheadline: 'Reliable remote admin, research, docs & inbox support.',
      points: [
        'Daily inbox, scheduling & follow-up coverage',
        'Clean spreadsheets, reports & slide formatting',
        'Responsive communication across time zones',
      ],
      caption:
        'Founders should focus on closing deals and growth — not chasing spreadsheets and calendar links.\n\nOutsource your admin, research, and client follow-ups to RuffNeck Entertainment’s reliable remote support.\n\nWhatsApp +234 803 380 7856 for monthly retainer options.',
      hashtags: '#VirtualAssistant #RemoteSupport #ExecutiveAssistant #SMEGrowth #RuffNeckEntertainment',
    },
  },
  {
    id: 'data-management',
    name: 'Data Science & Analysis',
    category: 'Digital',
    shortTagline: 'Exploratory analytics, forecasting, modeling & insights.',
    description:
      'Turn raw business datasets into statistically sound insights, customer segmentation, churn & demand forecasts, clean pipelines, and executive-ready analytical reports using Python, SQL, and Excel.',
    deliverables: [
      'Cleaned, validated & structured analysis dataset',
      'Statistical modeling, trends & forecasting report',
      'Executive recommendations written in plain English',
    ],
    keywords: [
      'data science',
      'data analysis',
      'predictive analytics',
      'forecasting',
      'statistical modeling',
      'SQL',
      'Python analytics',
      'Excel analysis',
    ],
    idealAudience: 'Executives, SMEs, NGOs, fintechs, retailers, researchers, and global ops teams',
    defaultGoal: 'Win data science, analytics & reporting retainers',
    buyerKeyword: 'data analysis',
    adObjective: 'Qualified inquiries for data science & analytics projects',
    ebookTopic: 'Applied Data Science & Business Analysis for Modern Organizations',
    wordTopic: 'Data Science, Forecasting & Performance Analytics Report',
    pptTopic: 'Turning Raw Data Into Predictive Business Decisions',
    speechTopic: 'Why Data Science Is No Longer Just for Tech Giants',
    videoTopic: 'How Raw Business Data Becomes Revenue-Generating Insights',
    recommendedTheme: 'forest_pro',
    recommendedPlatforms: ['linkedin', 'youtube', 'x', 'facebook'],
    ctaLabel: 'Book Data Analysis',
    samplePost: {
      headline: 'Turn Raw Data Into Winning Decisions',
      subheadline: 'Data science, forecasting, statistical analysis & executive reporting.',
      points: [
        'Spot revenue drivers, churn risks & hidden growth pockets',
        'Clean Excel, CSV, SQL & Python-ready analytical workflows',
        'Boardroom-ready breakdowns explained in plain English',
      ],
      caption:
        'Every organization already sits on valuable data — the advantage goes to the teams that decode it first.\n\nRuffNeck Entertainment delivers data science, statistical analysis, forecasting, and executive insights that turn messy spreadsheets into clear strategy.\n\nWhatsApp +234 803 380 7856 to analyze your dataset.',
      hashtags: '#DataScience #DataAnalysis #PredictiveAnalytics #BusinessIntelligence #RuffNeckEntertainment',
    },
  },
  {
    id: 'business-intelligence',
    name: 'Business Intelligence & KPI Dashboards',
    category: 'Digital',
    shortTagline: 'Executive Excel, Power BI & automated KPI dashboards.',
    description:
      'Design live executive scorecards, Power BI and Excel dashboards, automated financial & sales tracking, and cross-department KPI systems that eliminate manual reporting delays.',
    deliverables: [
      'Interactive Excel / Power BI KPI dashboard workbook',
      'Automated revenue, margin & cohort scorecards',
      'Drill-down management walkthrough & handover guide',
    ],
    keywords: [
      'business intelligence',
      'BI dashboards',
      'Power BI',
      'Excel dashboard',
      'KPI tracking',
      'executive reporting',
      'data visualization',
    ],
    idealAudience: 'CEOs, finance directors, operations leads, NGOs, and multi-branch SMEs',
    defaultGoal: 'Sell BI dashboard builds & automated management reporting',
    buyerKeyword: 'business intelligence',
    adObjective: 'WhatsApp requests for BI & executive dashboard builds',
    ebookTopic: 'The Business Intelligence Playbook: KPIs That Drive Profit',
    wordTopic: 'Business Intelligence Architecture & KPI Scorecard Specification',
    pptTopic: 'Executive Business Intelligence & Live KPI Reporting Deck',
    speechTopic: 'Replacing Guesswork With Real-Time Business Intelligence',
    videoTopic: 'From Raw Excel Sheet to Executive BI Dashboard in Minutes',
    recommendedTheme: 'clean_cobalt',
    recommendedPlatforms: ['linkedin', 'youtube', 'x', 'facebook'],
    ctaLabel: 'Build BI Dashboard',
    samplePost: {
      headline: 'See Your Whole Business at a Glance',
      subheadline: 'Executive Business Intelligence, Power BI & automated Excel KPI dashboards.',
      points: [
        'Track revenue, profit margins, sales & ops live',
        'Multi-sheet Excel & BI visuals ready for board meetings',
        'Clear variance explanations & recommended next moves',
      ],
      caption:
        'Stop waiting days for manual end-of-month spreadsheets.\n\nWe build executive Business Intelligence dashboards in Excel and Power BI that surface trends, bottlenecks, and winning products instantly.\n\nMessage +234 803 380 7856 to request a dashboard demo.',
      hashtags: '#BusinessIntelligence #BIDashboards #PowerBI #ExcelDashboard #RuffNeckEntertainment',
    },
  },
  {
    id: 'data-governance',
    name: 'Data Management & Governance',
    category: 'Digital',
    shortTagline: 'Structured databases, tracking sheets & data quality SOPs.',
    description:
      'Clean up fragmented spreadsheets, unify operational records into structured masters, enforce validation rules, and set up secure backup & reporting governance so every team works from one source of truth.',
    deliverables: [
      'Master cleaned & deduplicated spreadsheet/database',
      'Data validation rules & naming SOP playbook',
      'Automated quality audit & reporting cadence',
    ],
    keywords: ['data management', 'data governance', 'database cleanup', 'master spreadsheet', 'data quality'],
    idealAudience: 'Growing SMEs, NGOs, schools, clinics, logistics teams, and finance units',
    defaultGoal: 'Win recurring data cleanup & governance engagements',
    buyerKeyword: 'data management',
    adObjective: 'WhatsApp requests for data cleanup & governance audits',
    ebookTopic: 'One Source of Truth: Data Management & Governance for SMEs',
    wordTopic: 'Data Quality, Security & Governance Policy Manual',
    pptTopic: 'Building Clean, Reliable Business Data Systems',
    speechTopic: 'Why Clean Data Is the Foundation of Every AI & BI Project',
    videoTopic: 'Stop Losing Money to Messy Spreadsheets & Duplicate Records',
    recommendedTheme: 'editorial_light',
    recommendedPlatforms: ['linkedin', 'x', 'facebook', 'youtube'],
    ctaLabel: 'Organize Your Data',
    samplePost: {
      headline: 'One Clean Source of Truth',
      subheadline: 'Structured databases, spreadsheet governance & reliable team records.',
      points: [
        'Eliminate duplicate files & costly manual errors',
        'Validation rules & SOPs every staff member can follow',
        'Ready foundation for BI dashboards & AI automation',
      ],
      caption:
        'AI and Business Intelligence only work as well as the records underneath them.\n\nWe clean, unify, and govern your spreadsheets so every decision rests on trustworthy numbers.\n\nWhatsApp +234 803 380 7856 to start a data cleanup audit.',
      hashtags: '#DataManagement #DataGovernance #CleanData #BusinessSystems #RuffNeckEntertainment',
    },
  },
  {
    id: 'business-consultation',
    name: 'Business Consultation',
    category: 'Operations',
    shortTagline: 'Strategy, proposals, pitch decks & growth plans.',
    description:
      'Practical advisory for startups and growing enterprises covering business modeling, offer positioning, sales funnels, executive proposals, grant/investor decks, and operational clarity.',
    deliverables: [
      'Actionable growth & positioning roadmap',
      'Commercial proposals & executive reports',
      'Investor or stakeholder presentation decks',
    ],
    keywords: ['business plan', 'pitch deck', 'business proposal', 'growth strategy', 'startup consulting'],
    idealAudience: 'Founders, SME directors, NGOs, and new business launchers',
    defaultGoal: 'Book paid consultation calls & proposal packages',
    buyerKeyword: 'business proposal',
    adObjective: 'Consultation bookings via WhatsApp',
    ebookTopic: 'From Idea to Revenue: Practical Growth Playbook for SMEs',
    wordTopic: 'Strategic Growth Proposal & Commercial Feasibility Report',
    pptTopic: 'Investor & Partnership Pitch Deck — Executive Structure',
    speechTopic: 'Building Resilient, Profitable Businesses in Africa',
    videoTopic: '3 Reasons Great Business Proposals Win Approval Faster',
    recommendedTheme: 'obsidian_gold',
    recommendedPlatforms: ['linkedin', 'facebook', 'youtube', 'x'],
    ctaLabel: 'Book Consultation',
    samplePost: {
      headline: 'Clear Strategy. Stronger Proposals.',
      subheadline: 'Practical business advisory, growth roadmaps & winning pitch decks.',
      points: [
        'Sharper offers, pricing & customer acquisition plans',
        'Executive proposals formatted for decision makers',
        'Actionable 90-day milestones you can execute now',
      ],
      caption:
        'Busy does not always equal profitable.\n\nGet practical strategy sessions, commercial proposals, and investor-ready pitch decks tailored to Nigerian and global market realities.\n\nReach Zakariya Hassan on WhatsApp: +234 803 380 7856.',
      hashtags: '#BusinessConsulting #PitchDeck #SMEStrategy #NigeriaBusiness #RuffNeckEntertainment',
    },
  },
  {
    id: 'operations-logistics',
    name: 'Operations & Logistics',
    category: 'Operations',
    shortTagline: 'Process design, vendor coordination & SOP systems.',
    description:
      'Streamlined standard operating procedures, dispatch and fulfillment tracking, supplier coordination, and operational dashboards that keep service delivery reliable at scale.',
    deliverables: [
      'End-to-end SOPs & fulfillment checklists',
      'Tracking sheets for inventory, orders & vendors',
      'Bottleneck audit & turnaround optimization',
    ],
    keywords: ['operations management', 'logistics coordination', 'SOP manual', 'inventory tracking', 'supply chain'],
    idealAudience: 'Logistics companies, distributors, e-commerce operations, and multi-branch SMEs',
    defaultGoal: 'Secure operations audit & logistics coordination engagements',
    buyerKeyword: 'logistics',
    adObjective: 'Inquiries from SMEs & logistics operators',
    ebookTopic: 'Zero-Chaos Operations: SOPs & Tracking Systems for Growing Teams',
    wordTopic: 'Operations Standard Operating Procedure (SOP) Manual',
    pptTopic: 'Logistics Workflow Optimization & Fulfillment Control Deck',
    speechTopic: 'How Reliable Operations Turn One-Time Buyers Into Repeat Clients',
    videoTopic: 'How Simple SOP Checklists Stop Costly Delivery Mistakes',
    recommendedTheme: 'forest_pro',
    recommendedPlatforms: ['linkedin', 'facebook', 'x', 'instagram'],
    ctaLabel: 'Streamline Operations',
    samplePost: {
      headline: 'Stop Delays & Operational Chaos',
      subheadline: 'SOP systems, tracking sheets & smooth logistics coordination.',
      points: [
        'Clear step-by-step checklists every staff member follows',
        'Live Excel trackers for orders, stock & vendors',
        'Faster fulfillment with fewer costly errors',
      ],
      caption:
        'Growth breaks businesses that run on memory and scattered WhatsApp chats.\n\nRuffNeck Entertainment builds clean SOPs, order-tracking spreadsheets, and coordination workflows so your operations scale smoothly.\n\nWhatsApp +234 803 380 7856 for an operations review.',
      hashtags: '#Operations #LogisticsNigeria #SOPSystems #BusinessSystems #RuffNeckEntertainment',
    },
  },
];

export const RUFFNECK_ECOSYSTEM_PLATFORMS: RuffNeckServiceItem[] = [
  {
    id: 'platform-prospector',
    name: 'RuffNeck Prospector',
    kind: 'platform',
    liveUrl: 'https://ruffneck-prospector.vercel.app',
    category: 'Business & Commerce',
    shortTagline: 'Business prospecting & customer acquisition platform.',
    description:
      'Find real buyers, discover decision-makers, personalize outreach, and turn public buyer signals into qualified revenue opportunities.',
    deliverables: [
      'Buyer-intent keyword discovery across the web',
      'Lead pipeline & outreach sequence automation',
      'Personalized cold email & reply workflows',
    ],
    keywords: ['B2B prospecting', 'lead generation', 'cold outreach', 'sales pipeline', 'SaaS'],
    idealAudience: 'Founders, sales teams, agencies, freelancers, and growing SMEs in Africa & global',
    defaultGoal: 'Onboard early adopters, B2B teams, and strategic partners',
    buyerKeyword: 'lead generation tool',
    adObjective: 'Sign-ups and demo requests for RuffNeck Prospector',
    ebookTopic: 'Modern B2B Prospecting Playbook for African Founders & SMEs',
    wordTopic: 'RuffNeck Prospector Product Overview & Partner Brief',
    pptTopic: 'RuffNeck Prospector — Scaling Customer Acquisition With AI',
    speechTopic: 'Turning Conversations Into Customers With Smart Prospecting',
    videoTopic: 'How RuffNeck Prospector Finds Real Paying Buyers Fast',
    recommendedTheme: 'clean_cobalt',
    recommendedPlatforms: ['linkedin', 'x', 'facebook', 'youtube'],
    ctaLabel: 'Try Prospector',
    samplePost: {
      headline: 'Stop Guessing Where Your Next Client Is',
      subheadline: 'RuffNeck Prospector finds real buyers and automates outreach.',
      points: [
        'Search real buyer-intent posts by keyword',
        'Build qualified B2B pipelines in minutes',
        'Personalized outreach from Kano to global markets',
      ],
      caption:
        'Every growing business needs a repeatable way to find customers.\n\nRuffNeck Prospector helps founders, agencies, and SMEs discover active buyers and turn leads into conversations — part of the RuffNeck Entertainment technology ecosystem.\n\nExplore live: https://ruffneck-prospector.vercel.app',
      hashtags: RUFFNECK_BRAND.officialHashtags,
    },
  },
  {
    id: 'platform-exchange',
    name: 'RuffNeck Exchange',
    kind: 'platform',
    liveUrl: 'https://ruffneck-exchange.vercel.app',
    category: 'Business & Commerce',
    shortTagline: 'Digital marketplace for products, services & opportunities.',
    description:
      'A connected digital commerce marketplace built to link buyers, creators, digital sellers, and service providers seamlessly across Nigeria and beyond.',
    deliverables: [
      'Digital goods & service discovery storefront',
      'Trust-driven buyer-to-seller marketplace flow',
      'Ecosystem integration with RuffNeck platforms',
    ],
    keywords: ['digital marketplace', 'e-commerce Africa', 'sell digital products', 'online exchange'],
    idealAudience: 'Digital creators, service providers, online vendors, and SME buyers',
    defaultGoal: 'Recruit early merchants, digital sellers, and marketplace feedback',
    buyerKeyword: 'sell digital products Nigeria',
    adObjective: 'Merchant sign-ups and early marketplace adopters',
    ebookTopic: 'Selling Digital Products & Services Across Africa on Modern Marketplaces',
    wordTopic: 'RuffNeck Exchange Marketplace Architecture & Growth Brief',
    pptTopic: 'RuffNeck Exchange — Building Accessible Digital Commerce',
    speechTopic: 'Unlocking Digital Commerce for African Creators & SMEs',
    videoTopic: 'Why Digital Marketplaces Are the Future for Nigerian Creators',
    recommendedTheme: 'obsidian_gold',
    recommendedPlatforms: ['instagram', 'linkedin', 'facebook', 'x'],
    ctaLabel: 'Explore Exchange',
    samplePost: {
      headline: 'Buy, Sell & Scale Digital Value',
      subheadline: 'RuffNeck Exchange connects creators, sellers, and serious buyers.',
      points: [
        'Built for digital products & modern services',
        'Simple, accessible commerce experience',
        'Part of the 8-platform RuffNeck ecosystem',
      ],
      caption:
        'Digital commerce should be simple and accessible for African builders.\n\nRuffNeck Exchange brings creators, vendors, and buyers together inside one trusted marketplace ecosystem.\n\nTest it live & share feedback: https://ruffneck-exchange.vercel.app',
      hashtags: RUFFNECK_BRAND.officialHashtags,
    },
  },
  {
    id: 'platform-connect',
    name: 'RuffNeck Connect',
    kind: 'platform',
    liveUrl: 'https://ruffneck-connect.vercel.app',
    category: 'Business & Commerce',
    shortTagline: 'Networking, collaboration & strategic partnerships.',
    description:
      'Connects founders, professionals, mentors, technical builders, and business partners to collaborate, validate ideas, and unlock real opportunities.',
    deliverables: [
      'Structured networking for founders & talent',
      'Collaboration & opportunity discovery hub',
      'Cross-border startup ecosystem connections',
    ],
    keywords: ['startup networking', 'collaboration platform', 'African founders', 'partnerships'],
    idealAudience: 'Entrepreneurs, mentors, developers, investors, and collaborators',
    defaultGoal: 'Invite mentors, partners, investors, and founding members',
    buyerKeyword: 'startup community Nigeria',
    adObjective: 'Member sign-ups and strategic partnership inquiries',
    ebookTopic: 'The African Founder Network Playbook: Partnerships That Scale',
    wordTopic: 'RuffNeck Connect Ecosystem Partnership Proposal',
    pptTopic: 'RuffNeck Connect — Collaboration Without Borders',
    speechTopic: 'Why Strong Ecosystems Turn Solo Builders Into Scalable Companies',
    videoTopic: 'Meet the Networking Platform Built for African Builders',
    recommendedTheme: 'ruffneck_navy',
    recommendedPlatforms: ['linkedin', 'x', 'facebook', 'instagram'],
    ctaLabel: 'Join Connect',
    samplePost: {
      headline: 'Build Together. Grow Faster.',
      subheadline: 'RuffNeck Connect unites founders, talent, mentors & partners.',
      points: [
        'Discover collaborators & business opportunities',
        'Built from Kano for Africa & global builders',
        'Open for mentorship, feedback & partnerships',
      ],
      caption:
        'Building products is only one part of the journey — having the right people around you changes everything.\n\nJoin RuffNeck Connect to collaborate, exchange feedback, and grow alongside ambitious builders.\n\nExplore live: https://ruffneck-connect.vercel.app',
      hashtags: RUFFNECK_BRAND.officialHashtags,
    },
  },
  {
    id: 'platform-social-hub',
    name: 'RuffNeck Social Hub',
    kind: 'platform',
    liveUrl: 'https://ruffneck-social-hub.vercel.app',
    category: 'Business & Commerce',
    shortTagline: 'Digital community & audience engagement hub.',
    description:
      'The interactive community layer of the RuffNeck Entertainment ecosystem where users engage, share updates, learn together, and connect with every platform.',
    deliverables: [
      'Community updates & interactive discussions',
      'Audience engagement funnel across platforms',
      'Creator & brand spotlight space',
    ],
    keywords: ['digital community', 'social hub', 'audience engagement', 'African tech community'],
    idealAudience: 'Early adopters, creators, learners, gamers, and tech enthusiasts',
    defaultGoal: 'Grow active community members and daily conversations',
    buyerKeyword: 'tech community Nigeria',
    adObjective: 'Active community joins and early adopter feedback',
    ebookTopic: 'Building High-Trust Digital Communities Around Your Startup',
    wordTopic: 'RuffNeck Social Hub Community Strategy & Guidelines',
    pptTopic: 'RuffNeck Social Hub — Turning Audiences Into Ecosystems',
    speechTopic: 'Entertain, Educate, Sell: Community-First Product Growth',
    videoTopic: 'Inside RuffNeck Social Hub: One Community, Eight Platforms',
    recommendedTheme: 'ruffneck_navy',
    recommendedPlatforms: ['instagram', 'facebook', 'tiktok', 'x'],
    ctaLabel: 'Visit Social Hub',
    samplePost: {
      headline: 'One Community. Eight Platforms.',
      subheadline: 'Connect, share, learn & grow inside RuffNeck Social Hub.',
      points: [
        'Direct conversations with early adopters & builders',
        'Fresh updates across tech, EdTech & 3D games',
        'Entertain. Educate. Sell to the committed.',
      ],
      caption:
        'We are not just building a company. We are building a technology ecosystem.\n\nRuffNeck Social Hub brings our entire community together — from founders and learners to gamers and early adopters.\n\nJump in live: https://ruffneck-social-hub.vercel.app',
      hashtags: RUFFNECK_BRAND.officialHashtags,
    },
  },
  {
    id: 'platform-lms',
    name: 'RuffNeck LMS',
    kind: 'platform',
    liveUrl: 'https://ruffneck-lms.vercel.app',
    category: 'Learning & Development',
    shortTagline: 'Digital learning & practical skills development (EdTech).',
    description:
      'Accessible online learning management platform delivering practical courses, digital skills, career readiness, and AI education built for Africa and beyond.',
    deliverables: [
      'Structured online courses & learning paths',
      'Practical AI, career & digital skills training',
      'Scalable EdTech hub for learners & trainers',
    ],
    keywords: ['EdTech Africa', 'online learning', 'LMS Nigeria', 'digital skills', 'AI courses'],
    idealAudience: 'Students, graduates, career switchers, SME staff, and instructors',
    defaultGoal: 'Enroll early learners and onboard educators & training partners',
    buyerKeyword: 'online course platform Nigeria',
    adObjective: 'Learner registrations and EdTech partnerships',
    ebookTopic: 'EdTech for Africa: Designing Practical Skills Programs That Work',
    wordTopic: 'RuffNeck LMS Curriculum & Institutional Partnership Proposal',
    pptTopic: 'RuffNeck LMS — Making Practical Tech Education Accessible',
    speechTopic: 'Educate the Interested: Closing the Digital Skills Gap From Kano',
    videoTopic: 'Learn Practical AI & Career Skills Inside RuffNeck LMS',
    recommendedTheme: 'forest_pro',
    recommendedPlatforms: ['linkedin', 'youtube', 'facebook', 'instagram'],
    ctaLabel: 'Explore LMS',
    samplePost: {
      headline: 'Educate the Interested. Unlock Careers.',
      subheadline: 'RuffNeck LMS delivers practical digital & AI skills online.',
      points: [
        'Hands-on learning built for real-world work',
        'Accessible from mobile across Africa & beyond',
        'Open for learners, trainers & EdTech partners',
      ],
      caption:
        'Talent is everywhere — practical digital access is what multiplies it.\n\nRuffNeck LMS makes career, business, and AI skills development accessible so more people can turn learning into opportunity.\n\nExplore live: https://ruffneck-lms.vercel.app',
      hashtags: RUFFNECK_BRAND.officialHashtags,
    },
  },
  {
    id: 'platform-calloria',
    name: 'CALLORIA',
    kind: 'platform',
    liveUrl: 'https://calloria.vercel.app',
    category: 'Gaming & Simulation',
    shortTagline: '3D contact-centre career & operations simulation.',
    description:
      'An innovative 3D simulation experience immersing users in real-world contact-centre operations, customer service mastery, and career readiness.',
    deliverables: [
      'Interactive 3D contact-centre operations world',
      'Realistic career & customer-service scenarios',
      'Gamified skill-building simulation experience',
    ],
    keywords: ['3D simulation', 'serious games', 'contact centre training', 'career simulation', 'EdTech'],
    idealAudience: 'Job seekers, BPO/CX training academies, youth programs, and interactive tech fans',
    defaultGoal: 'Attract early players, EdTech evaluators, and CX training partners',
    buyerKeyword: 'call center training simulation',
    adObjective: 'Demo plays and BPO/training partnership conversations',
    ebookTopic: 'Serious Games & 3D Simulations for Workforce Readiness',
    wordTopic: 'CALLORIA 3D Operations Simulation — Investor & Pilot Brief',
    pptTopic: 'CALLORIA — Reimagining Contact-Centre Training in 3D',
    speechTopic: 'Why 3D Simulation Beats Boring Slides for Career Training',
    videoTopic: 'Inside CALLORIA: Our 3D Contact-Centre Career Simulation',
    recommendedTheme: 'clean_cobalt',
    recommendedPlatforms: ['youtube', 'linkedin', 'tiktok', 'x'],
    ctaLabel: 'Play CALLORIA',
    samplePost: {
      headline: 'Train Inside a Live 3D Contact Centre',
      subheadline: 'CALLORIA blends career training, operations & 3D simulation.',
      points: [
        'Realistic 3D customer-service environment',
        'Learn operations by doing, not just reading',
        'Built right in Kano for global readiness',
      ],
      caption:
        'What if preparing for a real operations career felt like stepping inside a 3D world?\n\nMeet CALLORIA — RuffNeck Entertainment’s 3D contact-centre career and operations simulation.\n\nTry it live & share feedback: https://calloria.vercel.app',
      hashtags: RUFFNECK_BRAND.officialHashtags,
    },
  },
  {
    id: 'platform-kano-run',
    name: 'Kano Run',
    kind: 'platform',
    liveUrl: 'https://kano-run.vercel.app',
    category: 'Gaming & Simulation',
    shortTagline: 'Fast-paced 3D driving game inspired by Kano.',
    description:
      'An interactive web-based 3D driving game celebrating Kano, Northern Nigeria’s vibrant energy — showcasing accessible African interactive entertainment right in the browser.',
    deliverables: [
      'Instant browser-playable 3D driving experience',
      'Authentic Kano-inspired visual flavor',
      'Zero-install cross-device interactive entertainment',
    ],
    keywords: ['3D driving game', 'African gaming', 'browser game Nigeria', 'Kano game', 'indie game'],
    idealAudience: 'Gamers, young Nigerians, African tech supporters, and interactive media partners',
    defaultGoal: 'Drive player trials, viral shares, and creator feedback',
    buyerKeyword: 'Nigerian 3D game',
    adObjective: 'Viral gameplay shares and browser plays',
    ebookTopic: 'Building Browser-Based 3D Games for African Audiences',
    wordTopic: 'Kano Run — Interactive Entertainment Showcase & Roadmap',
    pptTopic: 'Kano Run — Putting Northern Nigeria on the 3D Gaming Map',
    speechTopic: 'Entertain the Masses: Building Authentic African 3D Experiences',
    videoTopic: 'Play Kano Run: A 3D Driving Game Built in Kano, Nigeria',
    recommendedTheme: 'obsidian_gold',
    recommendedPlatforms: ['tiktok', 'instagram', 'youtube', 'x'],
    ctaLabel: 'Play Kano Run',
    samplePost: {
      headline: 'Drive the Streets of Kano in 3D',
      subheadline: 'Kano Run is instant browser entertainment built from Nigeria.',
      points: [
        'Play straight in your browser — no download',
        '3D driving energy inspired by Kano',
        'Built by RuffNeck Entertainment',
      ],
      caption:
        'Entertain the masses. Educate the interested. Sell to the committed.\n\nHit the road in Kano Run — our browser-based 3D driving game bringing Nigerian interactive entertainment straight to your screen.\n\nPlay live now: https://kano-run.vercel.app',
      hashtags: RUFFNECK_BRAND.officialHashtags,
    },
  },
  {
    id: 'platform-kano-keke',
    name: 'Kano Keke',
    kind: 'platform',
    liveUrl: 'https://kano-keke.vercel.app',
    category: 'Gaming & Simulation',
    shortTagline: 'Interactive keke gaming experience from Kano.',
    description:
      'A uniquely African interactive gaming experience inspired by the iconic Kano keke napep — built for instant browser fun, cultural identity, and viral community play.',
    deliverables: [
      'Unmistakably Kano-inspired interactive gameplay',
      'Lightweight browser play on mobile & desktop',
      'Fun gateway into the RuffNeck ecosystem',
    ],
    keywords: ['Kano Keke', 'African indie game', 'keke game', 'interactive entertainment', 'Nigeria'],
    idealAudience: 'Mobile/browser gamers, Northern Nigerian youth, diaspora, and game publishers',
    defaultGoal: 'Generate viral plays, shares, and player feedback',
    buyerKeyword: 'African browser game',
    adObjective: 'Shares, player feedback, and community growth',
    ebookTopic: 'From Local Culture to Global Play: African Interactive Media',
    wordTopic: 'Kano Keke Game Concept & Sponsorship Deck Brief',
    pptTopic: 'Kano Keke — Culture-Driven Interactive Gaming From Nigeria',
    speechTopic: 'Why African Stories Win in Interactive Entertainment',
    videoTopic: 'Have You Tried Kano Keke Yet? Play Free in Your Browser',
    recommendedTheme: 'forest_pro',
    recommendedPlatforms: ['tiktok', 'instagram', 'youtube', 'facebook'],
    ctaLabel: 'Play Kano Keke',
    samplePost: {
      headline: 'Hop Into Kano Keke — Live in 3D',
      subheadline: 'Iconic Kano streets reimagined as an interactive browser game.',
      points: [
        'Instant fun on phone or laptop browser',
        'Authentic Northern Nigerian vibe',
        'Part of the RuffNeck Gaming & Simulation lab',
      ],
      caption:
        'From iconic Kano keke rides to browser-ready interactive entertainment.\n\nTest your skills in Kano Keke and drop your feedback as we keep building, testing, and evolving across Africa!\n\nPlay live: https://kano-keke.vercel.app',
      hashtags: RUFFNECK_BRAND.officialHashtags,
    },
  },
];

export const ALL_RUFFNECK_ITEMS: RuffNeckServiceItem[] = [
  ...RUFFNECK_SERVICE_CATALOG,
  ...RUFFNECK_ECOSYSTEM_PLATFORMS,
];

export const STUDIO_QUICK_KEYWORDS = [
  'Data Science & Analysis',
  'Business Intelligence & KPI Dashboards',
  'Creative Services & AI Media',
  'CV & Career Services',
  'AI Solutions & Training',
  'Digital Marketing',
  'Website Development',
  'Design & Branding',
  'Business Consultation',
  'Virtual Assistance',
  'Operations & Logistics',
] as const;

export interface FlyerThemePalette {
  id: FlyerTheme;
  label: string;
  bg: string;
  bgAlt: string;
  accent: string;
  accentText: string;
  ink: string;
  inkMuted: string;
  cardBg: string;
  border: string;
}

export const FLYER_THEMES: Record<FlyerTheme, FlyerThemePalette> = {
  ruffneck_navy: {
    id: 'ruffneck_navy',
    label: 'RuffNeck Navy',
    bg: '#0B1E3A',
    bgAlt: '#102A50',
    accent: '#00B4D8',
    accentText: '#061325',
    ink: '#FFFFFF',
    inkMuted: '#CBD5E1',
    cardBg: 'rgba(255, 255, 255, 0.06)',
    border: 'rgba(0, 180, 216, 0.28)',
  },
  clean_cobalt: {
    id: 'clean_cobalt',
    label: 'Clean Cobalt',
    bg: '#FFFFFF',
    bgAlt: '#EFF6FF',
    accent: '#1D4ED8',
    accentText: '#FFFFFF',
    ink: '#0F172A',
    inkMuted: '#475569',
    cardBg: '#F8FAFC',
    border: '#CBD5E1',
  },
  editorial_light: {
    id: 'editorial_light',
    label: 'Editorial Slate',
    bg: '#F8F9FB',
    bgAlt: '#EEF1F6',
    accent: '#111827',
    accentText: '#FFFFFF',
    ink: '#111827',
    inkMuted: '#525866',
    cardBg: '#FFFFFF',
    border: '#D5DAE2',
  },
  obsidian_gold: {
    id: 'obsidian_gold',
    label: 'Obsidian Gold',
    bg: '#111318',
    bgAlt: '#1B1F27',
    accent: '#D4A853',
    accentText: '#111318',
    ink: '#FAF8F5',
    inkMuted: '#C7C2B8',
    cardBg: 'rgba(212, 168, 83, 0.07)',
    border: 'rgba(212, 168, 83, 0.3)',
  },
  forest_pro: {
    id: 'forest_pro',
    label: 'Forest Executive',
    bg: '#0E2923',
    bgAlt: '#153A32',
    accent: '#34D399',
    accentText: '#071B16',
    ink: '#F8FAFC',
    inkMuted: '#CBD5E1',
    cardBg: 'rgba(255, 255, 255, 0.06)',
    border: 'rgba(52, 211, 153, 0.28)',
  },
};

export const FLYER_ASPECT_DIMS = {
  square: { width: 1080, height: 1080, label: 'Square 1:1 (IG / FB)' },
  portrait: { width: 1080, height: 1350, label: 'Portrait 4:5 (IG / LinkedIn)' },
  landscape: { width: 1200, height: 630, label: 'Landscape (LinkedIn / X)' },
  story: { width: 1080, height: 1920, label: 'Story 9:16 (Status / TikTok)' },
} as const;

export const RUFFNECK_ASSETS = {
  logo: '/assets/aistudio/file_000000001eb071f498bf973904aedec2_c7b025f8.png',
  wideBanner: '/assets/aistudio/file_000000001d9082108c3fc7d6d7833cf0_8df2c83a.png',
  storyBanner: '/assets/aistudio/file_00000000b0408210a9c8cf5af16d9211_3a219a57.png',
  visionBoard: '/assets/aistudio/file_0000000069a881f4807e6d969bc22520_ca58212c.png',
  flyers: {
    servicesOverview: '/assets/aistudio/file_000000004de08243bbf1e8521d6defc4_ead91d01.png',
    graphicDesign: '/assets/aistudio/file_0000000091c48210a10ec943b4f18786_1c8f207d.png',
    digitalSolutions: '/assets/aistudio/file_000000001e2081f49bd4bb71c5ebce2b_5c118cba.png',
    aiAutomation: '/assets/aistudio/file_00000000ba308210b4c4a818154d4823_3dcc4944.png',
    aiTraining: '/assets/aistudio/file_00000000519881f48aefed4cd8a046b3_b593d8a8.png',
    webDev: '/assets/aistudio/file_000000004a608246acd4e6cad09a04ef_134e5999.png',
    computerSetup: '/assets/aistudio/file_00000000ca1081f4af09ff1d30e1e29a_977b5970.png',
    aiBusinessNew: '/assets/aistudio/file_00000000fd3481f4a210679313973f30_b7d8d45b.png',
    virtualAssistance: '/assets/aistudio/file_000000005c2c81f49c0fa0e6c67356f2_9e464a4e.png',
    itSupport: '/assets/aistudio/file_000000003b9082109aaa495067ca0c86_e48cd2a6.png',
    physicalServices: '/assets/aistudio/file_00000000a17881f486e51afde4e3ece4_9f32a139.png',
    atsCv: '/assets/aistudio/file_000000002b9c824385f6287f9d2d7b64_163629d6.png',
    careerPricing: '/assets/aistudio/file_00000000820081f49bc50fe9280cb242_00426b82.png',
  },
} as const;

export interface CareerPackage {
  id: string;
  name: string;
  priceNgn: number;
  priceLabel: string;
  summary: string;
  popular?: boolean;
  deliverables: string[];
}

export const CAREER_PRICING_PACKAGES: CareerPackage[] = [
  {
    id: 'cv-review',
    name: 'CV Review',
    priceNgn: 5000,
    priceLabel: '₦5,000',
    summary: 'Improve your existing CV',
    deliverables: ['Line-by-line audit & score', 'ATS keyword fixes', 'Formatting feedback'],
  },
  {
    id: 'ats-cv',
    name: 'Professional ATS CV',
    priceNgn: 10000,
    priceLabel: '₦10,000',
    summary: 'Get an ATS-friendly CV',
    deliverables: ['Modern ATS-ready rewrite', 'Role-targeted achievements', 'Editable Word + PDF'],
  },
  {
    id: 'cv-cover',
    name: 'CV + Cover Letter',
    priceNgn: 15000,
    priceLabel: '₦15,000',
    summary: 'A complete job application kit',
    popular: true,
    deliverables: ['Professional ATS CV', 'Tailored Cover Letter', '1 revision included'],
  },
  {
    id: 'cv-cover-linkedin',
    name: 'CV + Cover Letter + LinkedIn',
    priceNgn: 25000,
    priceLabel: '₦25,000',
    summary: 'Boost your professional presence',
    deliverables: ['ATS CV + Cover Letter', 'Full LinkedIn Optimization', 'Interview readiness tips'],
  },
];

export type FlyerServiceCategory =
  | 'Customer Support & VA'
  | 'IT & Physical Support'
  | 'AI, Data & Tech'
  | 'Career & CVs'
  | 'Design & Growth';

export interface RuffNeckFlyerService {
  id: string;
  title: string;
  tagline: string;
  category: FlyerServiceCategory;
  flyerUrl: string;
  description: string;
  priceHint: string;
  deliveryModes: string[];
  features: string[];
  ctaLabel: string;
  studioTab: 'social' | 'office' | 'growth' | 'prospector' | 'studio' | 'ebooks' | 'video';
}

export const RUFFNECK_FLYER_CATALOG: RuffNeckFlyerService[] = [
  {
    id: 'customer-support-va',
    title: 'Customer Support & Virtual Assistance',
    tagline: 'Delegate. Focus. Grow.',
    category: 'Customer Support & VA',
    flyerUrl: RUFFNECK_ASSETS.flyers.virtualAssistance,
    description:
      'Dedicated customer support, client follow-ups, inbox management, appointment scheduling, data entry, and administrative operations so your business never misses a message.',
    priceHint: 'Custom Monthly / Weekly Retainer',
    deliveryModes: ['Remote', 'Dedicated Desk', 'WhatsApp & Email'],
    features: [
      'Customer support & client follow-ups',
      'Email & calendar management',
      'Data entry & record keeping',
      'Internet research & lead lists',
      'Document preparation & formatting',
      'Appointment scheduling & admin support',
      'Online task coordination',
    ],
    ctaLabel: 'Book Support / VA',
    studioTab: 'studio',
  },
  {
    id: 'ai-business-bi',
    title: 'AI-Powered Business Solutions & BI',
    tagline: 'Work Smarter. Grow Faster.',
    category: 'AI, Data & Tech',
    flyerUrl: RUFFNECK_ASSETS.flyers.aiBusinessNew,
    description:
      'End-to-end AI automation, Data Analysis & Business Intelligence dashboards, digital transformation consulting, IT support, and capacity building for ambitious brands.',
    priceHint: 'Project or Retainer',
    deliveryModes: ['Remote', 'Global & Africa'],
    features: [
      'AI Solutions & Workflow Automation',
      'Data Analysis & Business Intelligence',
      'Digital Transformation Consulting',
      'Custom Software & Web Solutions',
      'IT Support & Virtual Assistance',
      'Digital Marketing & Brand Growth',
      'Training & Capacity Building',
    ],
    ctaLabel: 'Request AI & BI Proposal',
    studioTab: 'office',
  },
  {
    id: 'ai-automation',
    title: 'AI Automation & Business Optimization',
    tagline: 'Automate. Innovate. Expand.',
    category: 'AI, Data & Tech',
    flyerUrl: RUFFNECK_ASSETS.flyers.aiAutomation,
    description:
      'Leverage AI to automate repetitive processes, cut operational costs, integrate cloud tools, and accelerate sustainable business growth.',
    priceHint: 'Custom Quote',
    deliveryModes: ['Remote', 'Enterprise & SME'],
    features: [
      'AI Automation Solutions',
      'Business Process Optimization',
      'Cloud Integration & Solutions',
      'Digital Transformation Consulting',
      'IT Support & Advisory',
      'Custom Software Development',
    ],
    ctaLabel: 'Automate My Business',
    studioTab: 'prospector',
  },
  {
    id: 'it-support-services',
    title: 'IT Support & Technical Services',
    tagline: 'Reliable Tech Support, Always!',
    category: 'IT & Physical Support',
    flyerUrl: RUFFNECK_ASSETS.flyers.itSupport,
    description:
      'Fast, secure, and affordable remote and on-site IT support keeping your laptops, offices, printers, and Wi-Fi networks running smoothly.',
    priceHint: 'Per-Visit or Monthly Support',
    deliveryModes: ['On-Site Kano', 'Remote Worldwide'],
    features: [
      'Computer setup & configuration',
      'Troubleshooting & maintenance',
      'Software installation & updates',
      'Data backup & recovery',
      'Network & Wi-Fi support',
      'Printer setup & support',
    ],
    ctaLabel: 'Request IT Support',
    studioTab: 'studio',
  },
  {
    id: 'computer-setup',
    title: 'Computer Setup & Maintenance',
    tagline: 'Fast PC & Laptop Care',
    category: 'IT & Physical Support',
    flyerUrl: RUFFNECK_ASSETS.flyers.computerSetup,
    description:
      'Complete Windows installation, performance tuning, virus & malware removal, Wi-Fi & printer configuration, and data backup assistance.',
    priceHint: 'Fast Same-Day Booking',
    deliveryModes: ['On-Site Kano', 'Remote Support'],
    features: [
      'Windows installation & setup',
      'Software installation & updates',
      'Troubleshooting & performance tuning',
      'Virus & malware removal support',
      'Printer & Wi-Fi setup',
      'Data backup assistance',
    ],
    ctaLabel: 'Book PC Setup',
    studioTab: 'studio',
  },
  {
    id: 'physical-services',
    title: 'Physical IT & Digital Training Services',
    tagline: 'Technology That Works For You!',
    category: 'IT & Physical Support',
    flyerUrl: RUFFNECK_ASSETS.flyers.physicalServices,
    description:
      'Complete hands-on services for individuals, small businesses, and staff teams — covering hardware setup, business IT consulting, and live classroom training.',
    priceHint: 'Individual · SME · Group',
    deliveryModes: ['On-Site (By Appt)', 'One-on-One', 'Group Sessions', 'Remote'],
    features: [
      'Desktop, laptop & Microsoft Office setup',
      'Small business IT & website/email setup',
      'Excel support & business automation',
      'Computer fundamentals & MS Office training',
      'One-on-one & staff team training',
    ],
    ctaLabel: 'Book Physical / Team Service',
    studioTab: 'office',
  },
  {
    id: 'ai-literacy-training',
    title: 'AI Literacy & Practical Training',
    tagline: 'Learn. Apply. Grow.',
    category: 'AI, Data & Tech',
    flyerUrl: RUFFNECK_ASSETS.flyers.aiTraining,
    description:
      'Hands-on training programs teaching individuals and teams how to use ChatGPT and modern AI tools confidently for work, study, and business.',
    priceHint: 'Certificate of Completion Included',
    deliveryModes: ['Live Online', 'On-Site Kano', 'Corporate Team'],
    features: [
      'AI basics & practical everyday uses',
      'Popular AI tools (ChatGPT & more)',
      'Prompt engineering mastery',
      'AI in business & productivity',
      'Responsible AI use',
      'Hands-on projects & certificate',
    ],
    ctaLabel: 'Enroll in AI Training',
    studioTab: 'ebooks',
  },
  {
    id: 'web-development',
    title: 'Professional Web Development',
    tagline: 'Build. Grow. Succeed.',
    category: 'AI, Data & Tech',
    flyerUrl: RUFFNECK_ASSETS.flyers.webDev,
    description:
      'Modern, fast, mobile-responsive, and secure websites, e-commerce stores, WordPress sites, and custom web applications built to grow your brand online.',
    priceHint: 'Custom Build Quote',
    deliveryModes: ['Remote', 'Ongoing Maintenance'],
    features: [
      'Website design & development',
      'E-commerce solutions',
      'WordPress development',
      'Custom web applications',
      'Mobile-responsive websites',
      'Website maintenance & support',
    ],
    ctaLabel: 'Start Web Project',
    studioTab: 'growth',
  },
  {
    id: 'brand-graphic-design',
    title: 'Brand & Graphic Design',
    tagline: 'Your Brand Deserves to Stand Out!',
    category: 'Design & Growth',
    flyerUrl: RUFFNECK_ASSETS.flyers.graphicDesign,
    description:
      'Professional visual identities that build trust, attract customers, and make your brand impossible to ignore across print and social media.',
    priceHint: 'Affordable Creative Rates',
    deliveryModes: ['Remote', 'Fast Turnaround'],
    features: [
      'Logo design & brand identity',
      'Business cards & stationery',
      'Promotional flyers & posters',
      'Social media graphics',
      'Marketing designs & branded materials',
    ],
    ctaLabel: 'Order Brand Design',
    studioTab: 'social',
  },
  {
    id: 'career-cv-packages',
    title: 'Professional Career & CV Services',
    tagline: 'Your Career. Our Expertise.',
    category: 'Career & CVs',
    flyerUrl: RUFFNECK_ASSETS.flyers.careerPricing,
    description:
      'Stand out with professionally crafted ATS-friendly CVs, cover letters, LinkedIn optimization, and interview prep — transparent pricing from ₦5,000.',
    priceHint: '₦5,000 – ₦25,000',
    deliveryModes: ['Remote', 'Fast Delivery', '1 Revision Included'],
    features: [
      'CV Review — ₦5,000',
      'Professional ATS CV — ₦10,000',
      'CV + Cover Letter — ₦15,000 (Most Popular)',
      'CV + Cover Letter + LinkedIn — ₦25,000',
      'Interview preparation & career guidance',
    ],
    ctaLabel: 'Order CV Package',
    studioTab: 'office',
  },
  {
    id: 'ats-cv-services',
    title: 'ATS CV Writing & Review',
    tagline: 'Get Noticed. Get Hired.',
    category: 'Career & CVs',
    flyerUrl: RUFFNECK_ASSETS.flyers.atsCv,
    description:
      'Beat applicant tracking systems and catch recruiter attention with clean, quantified CVs and persuasive cover letters tailored to your target role.',
    priceHint: 'From ₦5,000',
    deliveryModes: ['Remote', 'Editable Word + PDF'],
    features: [
      'ATS-friendly CVs & resumes',
      'Professional cover letters',
      'CV review & rewriting',
      'Career support & guidance',
    ],
    ctaLabel: 'Upgrade My CV',
    studioTab: 'office',
  },
  {
    id: 'digital-solutions-suite',
    title: 'Digital Solutions One-Stop Suite',
    tagline: 'Build. Automate. Grow.',
    category: 'Design & Growth',
    flyerUrl: RUFFNECK_ASSETS.flyers.digitalSolutions,
    description:
      'Your single partner for Web & App Dev, AI Automation, Brand & Graphic Design, AI Literacy Training, IT Support, and Digital Marketing.',
    priceHint: 'Custom Bundle Quote',
    deliveryModes: ['Remote', 'On-Site Kano'],
    features: [
      'Web & App Development',
      'AI Automation & Solutions',
      'Brand & Graphic Design',
      'AI Literacy Training',
      'IT Support & Consulting',
      'Digital Marketing & SEO',
    ],
    ctaLabel: 'Partner With RuffNeck',
    studioTab: 'growth',
  },
  {
    id: 'ecosystem-services-overview',
    title: 'Complete Ecosystem & Services Overview',
    tagline: 'Smart Solutions. Real Impact.',
    category: 'Design & Growth',
    flyerUrl: RUFFNECK_ASSETS.flyers.servicesOverview,
    description:
      'Explore how RuffNeck Entertainment unites Business & Commerce, Learning & Development, Gaming & Simulation, and Technology Services under one brand.',
    priceHint: 'Partnerships & Custom Scopes',
    deliveryModes: ['Africa & Global'],
    features: [
      'Business & Commerce: Prospector, Exchange, Connect, Social Hub',
      'Learning & Development: RuffNeck LMS & Training',
      'Gaming & Simulation: CALLORIA, Kano Run, Kano Keke',
      'Technology Services: AI, Web, IT & Digital Transformation',
    ],
    ctaLabel: 'Partner / Collaborate',
    studioTab: 'video',
  },
];

