export type ProDocStudioId =
  | 'ats_cv'
  | 'cover_letter'
  | 'linkedin_az'
  | 'business_plan'
  | 'pitch_deck'
  | 'grant_proposal'
  | 'project_proposal'
  | 'sop_manual'
  | 'company_profile'
  | 'contract_nda'
  | 'marketing_playbook'
  | 'interview_bio';

export type ProDocGroup = 'career' | 'business' | 'operations';

export interface ProDocTemplateOption {
  id: string;
  label: string;
  description: string;
}

export interface ProDocStudioMeta {
  id: ProDocStudioId;
  number: number;
  group: ProDocGroup;
  title: string;
  shortTitle: string;
  badgeText: string;
  tagline: string;
  scoreLabel: string;
  accentHex: string;
  softBg: string;
  textHex: string;
  templates: ProDocTemplateOption[];
  subjectLabel: string;
  subjectPlaceholder: string;
  contextLabel: string;
  contextPlaceholder: string;
  goalsLabel: string;
  goalsPlaceholder: string;
  suggestions: string[];
  samplePreset: {
    subject: string;
    context: string;
    goals: string;
  };
  pricingNote?: string;
}

export interface ProDocTable {
  headers: string[];
  rows: string[][];
}

export interface ProDocSection {
  heading: string;
  body: string;
  bullets: string[];
  table?: ProDocTable;
}

export interface GeneratedProDocContent {
  title: string;
  subtitle: string;
  summary: string;
  scoreLabel: string;
  scoreValue: number;
  keywords: string[];
  sections: ProDocSection[];
  recommendations: string[];
  nextSteps: string[];
}

export const PRO_DOC_STUDIOS: ProDocStudioMeta[] = [
  {
    id: 'ats_cv',
    number: 1,
    group: 'career',
    title: 'ATS-Certified CV / Resume Builder',
    shortTitle: 'ATS CV / Resume',
    badgeText: 'ATS 90%+ Ready',
    tagline: 'Single-column, recruiter-tested CVs engineered to pass Workday, Greenhouse, Taleo & Nigerian job portals.',
    scoreLabel: 'ATS Match Score',
    accentHex: '#1D4ED8',
    softBg: 'bg-[#DBEAFE]',
    textHex: 'text-[#1E40AF]',
    pricingNote: 'From ₦5,000 service package',
    templates: [
      { id: 'classic_ats', label: 'Classic ATS Single-Column', description: 'Safest layout for automated scanners & global portals' },
      { id: 'modern_tech', label: 'Modern Tech & Data', description: 'Skills-forward layout with tool stack & impact metrics' },
      { id: 'executive', label: 'Executive Leadership', description: 'P&L ownership, board impact & strategic wins' },
      { id: 'graduate_nysc', label: 'Graduate / NYSC Entry', description: 'Highlights projects, internships, NYSC & certifications' },
      { id: 'uk_canada_intl', label: 'UK / Canada / US Format', description: 'International phrasing, zero photo/age bias fields' },
    ],
    subjectLabel: 'Full Name & Target Job Title',
    subjectPlaceholder: 'e.g. Amina Bello — Senior Data Analyst',
    contextLabel: 'Experience, Skills, Education & Certifications',
    contextPlaceholder: 'Paste your current CV notes, past roles, years of experience, tools (Excel, SQL, Power BI, Python), degree, and achievements...',
    goalsLabel: 'Target Job Description / Employer Keywords',
    goalsPlaceholder: 'Paste the job advert or key skills required so the CV mirrors exact ATS keywords...',
    suggestions: [
      'Quantify achievements with %, ₦/$, and time saved',
      'Mirror exact keywords from the job description',
      'Include Power BI, SQL, Excel & Stakeholder Reporting',
      'Add remote/global readiness and timezone flexibility',
      'Tailor for Nigerian Oil & Gas, Fintech, or Telecom',
    ],
    samplePreset: {
      subject: 'Ibrahim Musa — Business Intelligence & Data Analyst',
      context: '4 years experience analyzing retail & fintech sales data in Kano and Abuja. Built automated Excel & Power BI dashboards tracking ₦180M+ annual transactions, reduced weekly reporting time by 60%. Skilled in SQL, Python (pandas), Power BI, Google Sheets, Looker Studio. B.Sc. Statistics (BUK), Google Data Analytics Certificate. Email: ibrahim@example.com | Phone: +234 803 000 0000 | LinkedIn: linkedin.com/in/ibrahimmusa.',
      goals: 'Remote/hybrid Senior BI Analyst role at a pan-African fintech focusing on KPI dashboards, churn modeling, executive storytelling, and SQL ETL automation.',
    },
  },
  {
    id: 'cover_letter',
    number: 2,
    group: 'career',
    title: 'Tailored Cover Letter Studio',
    shortTitle: 'Cover Letter',
    badgeText: 'Job-Specific',
    tagline: 'Persuasive, human-sounding cover letters that connect your real achievements straight to the hiring manager’s pain points.',
    scoreLabel: 'Persuasion Score',
    accentHex: '#0284C7',
    softBg: 'bg-[#E0F2FE]',
    textHex: 'text-[#075985]',
    templates: [
      { id: 'corporate_std', label: 'Executive Corporate', description: 'Crisp 3–4 paragraph formal business letter' },
      { id: 'career_pivot', label: 'Career Switcher', description: 'Frames transferable strengths into the new industry' },
      { id: 'cold_pitch', label: 'Direct Hiring Manager Pitch', description: 'Short punchy letter for unadvertised roles' },
      { id: 'graduate_nysc', label: 'Graduate / Trainee', description: 'Energy, fast learning & verified project proof' },
      { id: 'international', label: 'Global / Remote Application', description: 'Highlights async communication & cross-border delivery' },
    ],
    subjectLabel: 'Applicant Name, Role & Company',
    subjectPlaceholder: 'e.g. Zainab Yusuf — Product Manager at Paystack',
    contextLabel: 'Your Best 2–3 Wins & Background',
    contextPlaceholder: 'Share your years of experience, top measurable wins, and why you fit this exact company...',
    goalsLabel: 'Company Challenge / Role Requirements',
    goalsPlaceholder: 'What is this role supposed to solve in the first 90 days?',
    suggestions: [
      'Open with a specific hook about the company mission',
      'Highlight a 90-day value plan in paragraph 3',
      'Keep under 350 words so recruiters read every line',
      'Match formal tone for banks/NGOs or warm tone for startups',
    ],
    samplePreset: {
      subject: 'Zainab Yusuf — Customer Operations Lead at Pan-African Fintech',
      context: '5 years leading a 14-agent support desk serving 40,000+ monthly mobile wallet users. Cut average resolution time from 18 hrs to 2.5 hrs, lifted CSAT from 74% to 94%, and trained teams on Zendesk & WhatsApp Business QA.',
      goals: 'Show immediate ability to scale ticket deflection, fraud-dispute turnaround, and VIP customer retention across Nigeria and Ghana.',
    },
  },
  {
    id: 'linkedin_az',
    number: 3,
    group: 'career',
    title: 'LinkedIn Optimization (A to Z)',
    shortTitle: 'LinkedIn A–Z',
    badgeText: 'Full Overhaul',
    tagline: 'Complete A–Z profile makeover: Headlines, SEO About, Experience bullets, Banner brief, Featured pins, Skills, 30-day posts & DM scripts.',
    scoreLabel: 'Profile Strength',
    accentHex: '#0A66C2',
    softBg: 'bg-[#DBEAFE]',
    textHex: 'text-[#1E3A8A]',
    pricingNote: 'From ₦10,000–₦25,000 full overhaul',
    templates: [
      { id: 'job_seeker', label: 'Job Seeker & Recruiter Magnet', description: 'Built to rank in LinkedIn Recruiter searches' },
      { id: 'founder_ceo', label: 'Founder / Agency Authority', description: 'Turns profile visitors into inbound client leads' },
      { id: 'freelancer', label: 'Freelancer / Consultant', description: 'Clear niche offer, social proof & booking CTA' },
      { id: 'tech_creator', label: 'Tech & Data Thought Leader', description: 'Portfolio-driven storytelling + content pillars' },
    ],
    subjectLabel: 'Name, Current Role & Target Niche',
    subjectPlaceholder: 'e.g. Zakariya Hassan — Founder, AI & Digital Solutions',
    contextLabel: 'Services/Experience, Key Wins & Audience',
    contextPlaceholder: 'Paste your current headline, services/jobs, top wins, tools, location, and target clients or recruiters...',
    goalsLabel: 'Primary LinkedIn Goal & CTA',
    goalsPlaceholder: 'e.g. Attract international B2B clients, remote job offers, partnerships, or speaking invites',
    suggestions: [
      'Generate 3 searchable headline formulas (220 chars)',
      'Add a 30-day creator content calendar (3 posts/week)',
      'Include recruiter & client cold DM scripts',
      'Include A–Z checklist (URL, Banner, Featured, Skills, Creator Mode)',
    ],
    samplePreset: {
      subject: 'Zakariya Hassan — Founder & Digital Transformation Strategist',
      context: 'Founder of RuffNeck Entertainment (CAC 3770977, SMEDAN, Est. 2022) in Kano, Nigeria. Delivers AI Automation, Data Science & BI dashboards, Web/App development, Brand Design, Customer Support Operations, and Digital Literacy training across Africa & global clients.',
      goals: 'Attract SME founders, NGOs, and enterprise leaders for consulting retainers, remote partnerships, and inbound WhatsApp/email leads.',
    },
  },
  {
    id: 'business_plan',
    number: 4,
    group: 'business',
    title: 'Comprehensive Business Plan (PDF)',
    shortTitle: 'Business Plan',
    badgeText: 'Investor / Bank PDF',
    tagline: 'Deep, descriptive 12-section business plans with TAM/SAM/SOM, competitive matrix, risk register & 3-year financial projections ready for PDF export.',
    scoreLabel: 'Bankability Score',
    accentHex: '#059669',
    softBg: 'bg-[#DCFCE7]',
    textHex: 'text-[#166534]',
    templates: [
      { id: 'investor_ready', label: 'Investor-Ready (Detailed)', description: 'Full 12-section plan with unit economics & exit path' },
      { id: 'boi_bank_loan', label: 'Bank / BOI / CBN Loan', description: 'Collateral, cashflow, repayment & DSCR emphasis' },
      { id: 'ngo_grant_plan', label: 'Grant & Impact Business Plan', description: 'Jobs created, SDG alignment & community outcomes' },
      { id: 'lean_startup', label: 'Lean Startup Roadmap', description: 'Fast MVP validation, low burn & 90-day milestones' },
      { id: 'expansion_franchise', label: 'Expansion / New Branch', description: 'Scaling an existing business into new cities' },
    ],
    subjectLabel: 'Business Name & Core Product/Service',
    subjectPlaceholder: 'e.g. Northern Agro-ColdChain Logistics Ltd',
    contextLabel: 'Location, Market, Team, Traction & Operations',
    contextPlaceholder: 'Describe what you sell, where you operate (rural/urban/global), customers, competitors, team, equipment needed, and current revenue if any...',
    goalsLabel: 'Startup / Expansion Capital & 3-Year Target',
    goalsPlaceholder: 'e.g. Seeking ₦15,000,000 for solar cold room + 2 delivery vans; target break-even by Month 11',
    suggestions: [
      'Include 3-Year Revenue, Cost & Net Profit projection table',
      'Include TAM / SAM / SOM market sizing breakdown',
      'Add Use-of-Funds allocation table & Break-Even notes',
      'Factor in Nigerian power, logistics, inflation & FX risks',
    ],
    samplePreset: {
      subject: 'Kano FreshHub — Solar Cold-Storage & Agro Distribution',
      context: 'Operating around Dawanau and Mile 12 supply corridors. Provides pay-per-crate solar cold storage and verified interstate dispatch for tomato, pepper, and leafy-green farmers and cooperatives. Founders have 7 years in agri-logistics and software.',
      goals: 'Raising ₦18,500,000 for one 10-ton solar cold room, insulated crates, digital booking app, and 6-month working capital. Break-even target Month 10–12.',
    },
  },
  {
    id: 'pitch_deck',
    number: 5,
    group: 'business',
    title: 'Investor Pitch Deck & One-Pager',
    shortTitle: 'Pitch Deck',
    badgeText: '12-Slide Script',
    tagline: 'Slide-by-slide investor story, headline copy, visual layout guide, Q&A prep & executive teaser ready to drop into PowerPoint or Canva.',
    scoreLabel: 'Investor Readiness',
    accentHex: '#7C3AED',
    softBg: 'bg-[#EDE9FE]',
    textHex: 'text-[#5B21B6]',
    templates: [
      { id: 'pre_seed', label: 'Pre-Seed / Angel Deck', description: 'Problem, vision, MVP proof & founding team strength' },
      { id: 'seed_series_a', label: 'Seed / Growth Equity', description: 'Traction, unit economics, CAC/LTV & scaling engine' },
      { id: 'sme_bank', label: 'SME Bank / Cooperative Pitch', description: 'Cash flow safety, orders pipeline & repayment plan' },
      { id: 'donor_sponsor', label: 'Corporate Sponsorship Deck', description: 'Brand reach, activations & partnership tiers' },
    ],
    subjectLabel: 'Venture Name & One-Line Pitch',
    subjectPlaceholder: 'e.g. KekePay — Smart Daily Payments for Tricycle Riders',
    contextLabel: 'Problem, Solution, Traction & Team',
    contextPlaceholder: 'Include customer pain, how your solution works, current users/revenue, pricing, and founder background...',
    goalsLabel: 'Funding Ask & Next 12-Month Milestones',
    goalsPlaceholder: 'e.g. Raising $150k to onboard 5,000 riders across 3 northern cities',
    suggestions: [
      'Write crisp 1-sentence slide titles (investor takeaway style)',
      'Include tough investor Q&A prep & strong answers',
      'Add a 1-page Executive Summary teaser email',
    ],
    samplePreset: {
      subject: 'RuffNeck Digital Hub — All-in-One SME Growth & Daily Utility Super-App',
      context: 'Serves Nigerian SMEs, youth, and everyday households with Airtime/Data exchange, 12 daily bill services, AI automation, career packages, and BI analytics. Registered CAC 3770977 & SMEDAN.',
      goals: 'Raising ₦50,000,000 seed round to automate VTpass/Paystack wallet APIs, expand agent network across 10 cities, and grow to 25,000 monthly active users.',
    },
  },
  {
    id: 'grant_proposal',
    number: 6,
    group: 'business',
    title: 'Grant, NGO & Donor Proposal',
    shortTitle: 'Grant Proposal',
    badgeText: 'Funding Ready',
    tagline: 'Structured donor proposals with Theory of Change, Objectives, Logframe Table, M&E Framework, Sustainability & Itemized Budget.',
    scoreLabel: 'Compliance Score',
    accentHex: '#0F766E',
    softBg: 'bg-[#CCFBF1]',
    textHex: 'text-[#115E59]',
    templates: [
      { id: 'youth_tech', label: 'Youth & Digital Skills Fund', description: 'Training, employability & entrepreneurship outcomes' },
      { id: 'community_ngo', label: 'Community / Rural Impact NGO', description: 'Health, water, education & cooperative livelihoods' },
      { id: 'sme_innovation', label: 'SME / Women Innovation Grant', description: 'TEF, BOI, AfDB & foundation enterprise grants' },
      { id: 'csr_sponsorship', label: 'Corporate CSR Request', description: 'Co-branded community impact & measurable PR' },
    ],
    subjectLabel: 'Project Title & Applicant Organization',
    subjectPlaceholder: 'e.g. Digital Future Kano — 500 Youth AI & Data Bootcamp',
    contextLabel: 'Community Problem, Beneficiaries & Track Record',
    contextPlaceholder: 'Who benefits (number, location, gender/youth share), why urgent, and your organization’s experience...',
    goalsLabel: 'Requested Grant Amount, Duration & Outputs',
    goalsPlaceholder: 'e.g. ₦12,000,000 over 6 months to train 500 youth with 70% job/freelance placement target',
    suggestions: [
      'Include Results Framework / Logframe table (Indicators & Means of Verification)',
      'Add itemized budget breakdown table with % share',
      'Map outcomes to relevant UN SDGs',
    ],
    samplePreset: {
      subject: 'SkillUp North — Rural & Urban Youth AI Literacy & Employability Cohort',
      context: '6-month practical program equipping 300 graduates, women, and artisans across Kano and Jigawa with Excel, Data Analytics, Canva/Brand Design, Customer Support, and AI productivity skills.',
      goals: 'Requesting ₦10,500,000 for training hub internet/solar, stipends, facilitators, LMS hosting, and M&E tracking.',
    },
  },
  {
    id: 'project_proposal',
    number: 7,
    group: 'business',
    title: 'Commercial Proposal & Quote',
    shortTitle: 'Client Proposal',
    badgeText: 'Win Deals',
    tagline: 'High-converting client proposals with Scope of Work, Deliverables Matrix, Milestones, Tiered Pricing & Sign-off block.',
    scoreLabel: 'Close-Readiness',
    accentHex: '#D97706',
    softBg: 'bg-[#FEF3C7]',
    textHex: 'text-[#92400E]',
    templates: [
      { id: 'web_ai_agency', label: 'Web, App & AI Automation', description: 'Technical scope, stack, QA, hosting & handover' },
      { id: 'data_bi', label: 'Data Science & BI Dashboard', description: 'Data audit, ETL, KPI visuals & training' },
      { id: 'branding_marketing', label: 'Branding & Social Media', description: 'Identity kit, flyers, content calendar & ads' },
      { id: 'consulting_retainer', label: 'Monthly Consulting Retainer', description: 'SLA tiers, reporting cadence & KPIs' },
    ],
    subjectLabel: 'Client Name & Project Title',
    subjectPlaceholder: 'e.g. Zenith Foods — Sales Analytics Dashboard & WhatsApp Bot',
    contextLabel: 'Client Pain Points, Scope & Deliverables',
    contextPlaceholder: 'What problem is the client facing? What exactly will you build or deliver?',
    goalsLabel: 'Timeline, Pricing Tiers & Payment Terms',
    goalsPlaceholder: 'e.g. 4 weeks delivery; Starter ₦450k / Growth ₦850k / Enterprise ₦1.5M; 50% upfront, 50% handover',
    suggestions: [
      'Offer 3 tiered pricing options (Good / Better / Best)',
      'Clearly list Out-of-Scope items to prevent scope creep',
      'End with a clean Client Acceptance & Signature block',
    ],
    samplePreset: {
      subject: 'Sahel Logistics — Automated Dispatch Portal & Monthly BI Reporting',
      context: 'Client currently tracks 120 daily shipments manually in WhatsApp groups and paper notebooks, causing missed deliveries and delayed invoicing.',
      goals: 'Build a lightweight web tracking portal, automated Excel/PDF invoice generator, and executive KPI dashboard in 5 weeks. Proposed fee: ₦1,200,000 (50/30/20 milestones).',
    },
  },
  {
    id: 'sop_manual',
    number: 8,
    group: 'operations',
    title: 'SOP & Operations Manual',
    shortTitle: 'SOP Manual',
    badgeText: 'Scale Teams',
    tagline: 'Crystal-clear Standard Operating Procedures so your staff execute every task consistently without needing constant supervision.',
    scoreLabel: 'Clarity Score',
    accentHex: '#4F46E5',
    softBg: 'bg-[#E0E7FF]',
    textHex: 'text-[#3730A3]',
    templates: [
      { id: 'customer_support', label: 'Customer Support & QA Desk', description: 'Ticket triage, SLAs, scripts & escalation matrix' },
      { id: 'sales_crm', label: 'Sales & Lead Follow-Up', description: 'Qualification, CRM hygiene & closing cadence' },
      { id: 'retail_pos', label: 'Retail, POS & Inventory', description: 'Opening/closing, cash balancing & stock audits' },
      { id: 'hr_onboarding', label: 'Staff Onboarding & HR', description: 'Day 1 to Day 90 checklist & performance review' },
    ],
    subjectLabel: 'Process / Department Name & Company',
    subjectPlaceholder: 'e.g. Daily WhatsApp Order & Refund SOP — Retail Store',
    contextLabel: 'Current Workflow, Roles & Tools Used',
    contextPlaceholder: 'List the team roles involved, tools (WhatsApp, Excel, POS, CRM), and common mistakes to eliminate...',
    goalsLabel: 'Target SLA, Quality Standard & KPIs',
    goalsPlaceholder: 'e.g. Reply within 10 mins, reconcile daily cash at 6 PM, keep refund error rate below 1%',
    suggestions: [
      'Include a Roles & Responsibilities (RACI) table',
      'Include step-by-step numbered actions with time limits',
      'Add an Escalation Matrix for urgent issues',
    ],
    samplePreset: {
      subject: 'Omnichannel Customer Support & Escalation SOP',
      context: 'Team of 5 remote agents handling WhatsApp, Instagram DM, email, and phone orders between 8 AM and 8 PM WAT. Need consistent tone, verification rules, and refund escalation.',
      goals: 'First reply under 5 minutes, 90% first-contact resolution, zero unauthorized refunds, and weekly CSAT score tracking.',
    },
  },
  {
    id: 'company_profile',
    number: 9,
    group: 'business',
    title: 'Company Profile & Capability Deck',
    shortTitle: 'Company Profile',
    badgeText: 'B2B / Tenders',
    tagline: 'Authoritative corporate profiles for government tenders, enterprise procurement, banks, partnerships & client onboarding.',
    scoreLabel: 'Authority Score',
    accentHex: '#0F172A',
    softBg: 'bg-[#E2E8F0]',
    textHex: 'text-[#0F172A]',
    templates: [
      { id: 'agency_tech', label: 'Tech, AI & Creative Agency', description: 'Digital solutions, case frameworks & SLA trust' },
      { id: 'procurement_tender', label: 'Procurement / Gov Tender', description: 'Compliance, RC/TIN, capacity & HSE statement' },
      { id: 'agro_trading', label: 'Agro, Supply & Logistics', description: 'Sourcing capacity, fleet & delivery footprint' },
      { id: 'ngo_profile', label: 'NGO / Foundation Profile', description: 'Mandate, governance, impact stats & donors' },
    ],
    subjectLabel: 'Company Name, Industry & Tagline',
    subjectPlaceholder: 'e.g. RuffNeck Entertainment — AI, Digital Transformation & Business Solutions',
    contextLabel: 'Registration, Services, Projects & Leadership',
    contextPlaceholder: 'Include Est. year, CAC/SMEDAN/TIN details, core service lines, locations served, notable achievements, and founder bio...',
    goalsLabel: 'Target Readers (Tenders, Corporates, Partners)',
    goalsPlaceholder: 'e.g. Win SME & NGO contracts, corporate design retainers, and software builds',
    suggestions: [
      'Highlight CAC, SMEDAN, TIN & compliance readiness clearly',
      'Group offerings into clear pillars with deliverables',
      'Include Core Values, Leadership Bio & Contact Sheet',
    ],
    samplePreset: {
      subject: 'RuffNeck Entertainment — Your Partner in Digital Growth',
      context: 'Established 2022 in Kano, Nigeria (CAC 3770977, SMEDAN registered). Founder: Zakariya Hassan. Delivers AI Solutions & Automation, Data Science & BI, Web & App Development, Brand & Graphic Design, Digital Marketing, Customer Support Services, Career/CV & LinkedIn Packages, LMS training, and 8 proprietary digital platforms.',
      goals: 'Present a polished commercial capability profile for enterprise clients, NGOs, schools, and international partners.',
    },
  },
  {
    id: 'contract_nda',
    number: 10,
    group: 'operations',
    title: 'Service Agreement, NDA & MoU Draft',
    shortTitle: 'Contracts & NDA',
    badgeText: 'Draft Template',
    tagline: 'Structured plain-English legal draft templates for clients, freelancers, partners & vendors. Always review final text with a licensed lawyer.',
    scoreLabel: 'Clause Coverage',
    accentHex: '#B91C1C',
    softBg: 'bg-[#FEE2E2]',
    textHex: 'text-[#991B1B]',
    templates: [
      { id: 'service_agreement', label: 'Service / Retainer Agreement', description: 'Scope, payment schedule, revisions & IP transfer' },
      { id: 'mutual_nda', label: 'Mutual Non-Disclosure (NDA)', description: 'Protects trade secrets, code, data & pricing' },
      { id: 'partnership_mou', label: 'Partnership / JV MoU', description: 'Roles, revenue split, governance & exit terms' },
      { id: 'offer_letter', label: 'Employment / Contractor Offer', description: 'Compensation, duties, confidentiality & probation' },
    ],
    subjectLabel: 'Document Type & Parties Involved',
    subjectPlaceholder: 'e.g. Service Agreement — RuffNeck Entertainment & Client Ltd',
    contextLabel: 'Core Terms, Payment, Duration & IP Rights',
    contextPlaceholder: 'State governing jurisdiction (e.g. Federal Republic of Nigeria), total fee, deposit/milestones, revision limits, and confidentiality period...',
    goalsLabel: 'Special Clauses or Protections Needed',
    goalsPlaceholder: 'e.g. Late payment fee, IP transfers only after final payment, 30-day termination notice',
    suggestions: [
      'Specify IP ownership transfers only after full payment',
      'Include clear revision caps & change-order rules',
      'Add dispute resolution (mediation before court) & signature block',
    ],
    samplePreset: {
      subject: 'Digital Services Agreement — Agency & SME Client',
      context: 'Provider: RuffNeck Entertainment (Kano, Nigeria). Client: Retail SME. Project: Brand Identity + Website + 3-Month Social Media Management. Total Fee: ₦950,000 (50% deposit, 50% on launch). Governing law: Federal Republic of Nigeria.',
      goals: 'Clear scope, max 2 revision rounds per deliverable, confidentiality, IP transfer upon final payment, and 14-day termination notice.',
    },
  },
  {
    id: 'marketing_playbook',
    number: 11,
    group: 'business',
    title: 'Marketing, Launch & Sales Playbook',
    shortTitle: 'Marketing Plan',
    badgeText: '90-Day Growth',
    tagline: 'End-to-end go-to-market strategy covering rural/local/suburban/urban audiences, offers, channels, content calendar & conversion scripts.',
    scoreLabel: 'Growth Score',
    accentHex: '#EA580C',
    softBg: 'bg-[#FFEDD5]',
    textHex: 'text-[#9A3412]',
    templates: [
      { id: 'product_launch', label: '90-Day Product Launch', description: 'Waitlist, teaser, launch week & retention loops' },
      { id: 'local_to_urban', label: 'Rural, Local & Urban Reach', description: 'WhatsApp, radio, street + digital omnichannel plan' },
      { id: 'b2b_outbound', label: 'B2B Lead Gen Playbook', description: 'LinkedIn, cold email, referral & demo scripts' },
      { id: 'seasonal_promo', label: 'Seasonal / Holiday Promo', description: 'Eid, Christmas, Back-to-School & Black Friday' },
    ],
    subjectLabel: 'Brand / Product & Launch Goal',
    subjectPlaceholder: 'e.g. Launch of Affordable SME Bookkeeping & Data Service',
    contextLabel: 'Target Audience, Price, Budget & Channels',
    contextPlaceholder: 'Describe who buys, price point, monthly ad budget, strongest channels (WhatsApp, Instagram, TikTok, Facebook, LinkedIn, Radio)...',
    goalsLabel: '90-Day Sales or Lead Target',
    goalsPlaceholder: 'e.g. 200 paying customers in 90 days with ₦150,000 monthly promo budget',
    suggestions: [
      'Include ICP Persona table & core messaging angles',
      'Add a 4-week channel & content execution calendar',
      'Write WhatsApp broadcast & follow-up closing scripts',
    ],
    samplePreset: {
      subject: '90-Day Growth Playbook — RuffNeck Career, Data & Digital Services',
      context: 'Targeting Nigerian graduates, job seekers, SMEs, and remote workers across Instagram, LinkedIn, TikTok, WhatsApp Status, and campus communities. Offers start at ₦5,000 (ATS CV) up to ₦150,000+ (Web/BI/Automation).',
      goals: 'Generate 150 paid CV/LinkedIn orders and 15 SME web/automation clients within 90 days.',
    },
  },
  {
    id: 'interview_bio',
    number: 12,
    group: 'career',
    title: 'Interview Prep, Bio & Brand Kit',
    shortTitle: 'Interview & Bio',
    badgeText: 'Q&A + Pitch',
    tagline: 'Role-specific STAR interview answers, salary negotiation scripts, 30s/60s elevator pitches & conference/press executive bios.',
    scoreLabel: 'Confidence Score',
    accentHex: '#9333EA',
    softBg: 'bg-[#F3E8FF]',
    textHex: 'text-[#6B21A8]',
    templates: [
      { id: 'star_interview', label: 'Full Interview Q&A Coach', description: '10 likely questions + tailored STAR answers' },
      { id: 'executive_bio', label: 'Speaker & Press Bio Pack', description: '50-word, 150-word & 350-word bios + intro' },
      { id: 'salary_negotiation', label: 'Salary & Offer Negotiation', description: 'Word-for-word scripts for base, bonus & equity' },
      { id: '90_day_plan', label: 'First 90-Day Leadership Plan', description: 'Impress hiring panels with a 30/60/90 roadmap' },
    ],
    subjectLabel: 'Name, Role & Target Interview/Event',
    subjectPlaceholder: 'e.g. Sadiq Bello — Senior Operations Manager Interview',
    contextLabel: 'Your Experience, Strengths & Concerns',
    contextPlaceholder: 'Paste your background, biggest challenges, employment gaps to address, or speaking event audience...',
    goalsLabel: 'Desired Outcome or Salary Target',
    goalsPlaceholder: 'e.g. Confidently handle technical/behavioral questions and negotiate ₦850k–₦1.1M/month or $2,500 remote',
    suggestions: [
      'Include tough trap questions ("biggest weakness", "why leaving")',
      'Include smart questions to ask the interviewer back',
      'Add a 30-second elevator pitch for networking events',
    ],
    samplePreset: {
      subject: 'Fatima Danjuma — Data Analyst Final-Round Interview & Brand Bio',
      context: '3 years experience with Excel, SQL, and Power BI in telecom and e-commerce. Preparing for a panel interview with the Head of Growth and CFO; also wants a short speaker bio for LinkedIn & webinars.',
      goals: 'Deliver concise STAR answers showing revenue impact and negotiate competitive remote compensation.',
    },
  },
];

export const PRO_DOC_STUDIO_BY_ID: Record<ProDocStudioId, ProDocStudioMeta> =
  Object.fromEntries(PRO_DOC_STUDIOS.map((s) => [s.id, s])) as Record<
    ProDocStudioId,
    ProDocStudioMeta
  >;

export const PRO_DOC_TONES = [
  'Executive & Authoritative',
  'Modern & Persuasive',
  'Warm & Approachable',
  'Formal & Technical',
  'Investor & Board-Ready',
];

export const PRO_DOC_REGIONS = [
  'Nigeria & West Africa',
  'Pan-African & Emerging Markets',
  'Global / Remote (US, UK, Canada, EU)',
  'UK & Europe Standard',
  'US & Canada Standard',
];

export const PRO_DOC_CURRENCIES = ['NGN (₦)', 'USD ($)', 'GBP (£)', 'EUR (€)'];

export const PRO_DOC_DEPTHS = [
  { id: 'concise', label: 'Concise (1–2 pages)' },
  { id: 'standard', label: 'Standard Detailed (3–5 pages)' },
  { id: 'comprehensive', label: 'Comprehensive Executive (6–10+ pages)' },
];

export function formatProDocMarkdown(
  doc: GeneratedProDocContent,
  meta?: { studioTitle?: string; templateLabel?: string; brandFooter?: boolean },
): string {
  const lines: string[] = [];
  lines.push(`# ${doc.title}`);
  if (doc.subtitle) lines.push(`*${doc.subtitle}*`);
  lines.push('');
  if (meta?.studioTitle || meta?.templateLabel) {
    lines.push(
      `> ${[meta.studioTitle, meta.templateLabel].filter(Boolean).join(' · ')} | ${doc.scoreLabel}: **${doc.scoreValue}/100**`,
    );
    lines.push('');
  }
  if (doc.summary) {
    lines.push('## Executive Overview');
    lines.push(doc.summary);
    lines.push('');
  }
  if (doc.keywords.length > 0) {
    lines.push(`**Key Keywords / Focus Terms:** ${doc.keywords.join(' · ')}`);
    lines.push('');
  }
  for (const sec of doc.sections) {
    lines.push(`## ${sec.heading}`);
    if (sec.body) {
      lines.push(sec.body);
      lines.push('');
    }
    for (const b of sec.bullets) {
      lines.push(`- ${b}`);
    }
    if (sec.bullets.length > 0) lines.push('');
    if (sec.table && sec.table.headers.length > 0) {
      lines.push(`| ${sec.table.headers.join(' | ')} |`);
      lines.push(`| ${sec.table.headers.map(() => '---').join(' | ')} |`);
      for (const row of sec.table.rows) {
        lines.push(`| ${row.join(' | ')} |`);
      }
      lines.push('');
    }
  }
  if (doc.recommendations.length > 0) {
    lines.push('## Expert Recommendations & Upgrade Tips');
    for (const r of doc.recommendations) lines.push(`- ${r}`);
    lines.push('');
  }
  if (doc.nextSteps.length > 0) {
    lines.push('## Action Checklist');
    for (const s of doc.nextSteps) lines.push(`- [ ] ${s}`);
    lines.push('');
  }
  if (meta?.brandFooter) {
    lines.push('---');
    lines.push('*Prepared with RuffNeck Entertainment App · https://ruffneck-entertainment.vercel.app*');
  }
  return lines.join('\n');
}
