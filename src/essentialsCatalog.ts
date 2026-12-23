export type EssentialCategory =
  | 'electricity'
  | 'cable_tv'
  | 'airtime'
  | 'exam_pins'
  | 'internet'
  | 'betting'
  | 'bulk_sms'
  | 'cac_tax'
  | 'identity'
  | 'gift_cards'
  | 'travel_logistics'
  | 'bills_agency';

export type EssentialFlowType = 'vtpass_direct' | 'assisted';

export interface EssentialServiceMeta {
  id: EssentialCategory;
  number: number;
  title: string;
  shortTitle: string;
  tagline: string;
  flowType: EssentialFlowType;
  badgeText: string;
  accentHex: string;
  softBg: string;
  textHex: string;
  customerRefLabel: string;
  customerRefPlaceholder: string;
  customerRefHelp: string;
  sensitiveRef?: boolean;
  quickAmounts?: number[];
  popular?: boolean;
}

export interface EssentialProvider {
  id: string;
  category: EssentialCategory;
  name: string;
  shortName: string;
  vtpassServiceId?: string;
  note?: string;
  region?: string;
  featured?: boolean;
}

export interface EssentialPlan {
  id: string;
  category: EssentialCategory;
  providerId: string;
  name: string;
  description: string;
  priceNgn: number;
  validity?: string;
  vtpassVariationCode?: string;
  popular?: boolean;
  unitValue?: number; // e.g. SMS units, quantity multiplier base
}

export const ESSENTIAL_CATEGORIES: EssentialServiceMeta[] = [
  {
    id: 'electricity',
    number: 1,
    title: 'Electricity Bills (Prepaid & Postpaid)',
    shortTitle: 'Electricity',
    tagline: 'Pay KEDCO, IKEDC, EKEDC, AEDC & all 11 Nigerian DisCos and get your meter token fast.',
    flowType: 'vtpass_direct',
    badgeText: 'All 11 DisCos',
    accentHex: '#F59E0B',
    softBg: 'bg-[#FEF3C7]',
    textHex: 'text-[#92400E]',
    customerRefLabel: 'Meter Number',
    customerRefPlaceholder: 'e.g. 04123456789',
    customerRefHelp: 'Enter your prepaid or postpaid meter number (10–13 digits).',
    quickAmounts: [2000, 5000, 10000, 20000, 50000],
    popular: true,
  },
  {
    id: 'cable_tv',
    number: 2,
    title: 'Cable TV & Streaming',
    shortTitle: 'Cable TV',
    tagline: 'Renew DStv, GOtv, StarTimes & Showmax bouquets without leaving your screen.',
    flowType: 'vtpass_direct',
    badgeText: 'Instant Renewal',
    accentHex: '#2563EB',
    softBg: 'bg-[#DBEAFE]',
    textHex: 'text-[#1E40AF]',
    customerRefLabel: 'Smartcard / IUC Number',
    customerRefPlaceholder: 'e.g. 7012345678',
    customerRefHelp: 'Found on the back of your decoder or by pressing the Settings button.',
    popular: true,
  },
  {
    id: 'airtime',
    number: 3,
    title: 'Airtime Top-Up (2% Discount)',
    shortTitle: 'Airtime VTU',
    tagline: 'Instant MTN, Airtel, Glo & 9mobile recharge with automatic 2% savings on every top-up.',
    flowType: 'vtpass_direct',
    badgeText: 'Save 2%',
    accentHex: '#10B981',
    softBg: 'bg-[#DCFCE7]',
    textHex: 'text-[#166534]',
    customerRefLabel: 'Recipient Phone Number',
    customerRefPlaceholder: 'e.g. 0803 123 4567',
    customerRefHelp: 'Auto-detects MTN, Airtel, Glo, or 9mobile from Nigerian prefixes.',
    quickAmounts: [200, 500, 1000, 2000, 5000, 10000],
    popular: true,
  },
  {
    id: 'exam_pins',
    number: 4,
    title: 'Exam Scratch Cards & e-PINs',
    shortTitle: 'Exam e-PINs',
    tagline: 'Order WAEC, NECO, JAMB UTME/DE, NABTEB & NBAIS result checker tokens and e-PINs.',
    flowType: 'vtpass_direct',
    badgeText: 'WAEC · JAMB',
    accentHex: '#7C3AED',
    softBg: 'bg-[#EDE9FE]',
    textHex: 'text-[#5B21B6]',
    customerRefLabel: 'Phone / Email for PIN Delivery',
    customerRefPlaceholder: 'e.g. 0803 123 4567',
    customerRefHelp: 'Your exam e-PIN or token receipt is sent to this contact.',
    popular: true,
  },
  {
    id: 'internet',
    number: 5,
    title: 'Home & Office Broadband',
    shortTitle: 'Wi-Fi / ISP',
    tagline: 'Top up Spectranet, Smile, MTN 5G, Airtel SmartBox & Starlink Nigeria internet plans.',
    flowType: 'vtpass_direct',
    badgeText: '5G · Fiber',
    accentHex: '#0284C7',
    softBg: 'bg-[#E0F2FE]',
    textHex: 'text-[#075985]',
    customerRefLabel: 'Modem / Account / Kit ID',
    customerRefPlaceholder: 'e.g. 1200456789',
    customerRefHelp: 'Enter your ISP account ID, Smile number, or router serial/phone.',
  },
  {
    id: 'betting',
    number: 6,
    title: 'Betting Wallet Funding',
    shortTitle: 'Betting',
    tagline: 'Fund SportyBet, Bet9ja, 1xBet, BetKing, MSport & BetWay wallets quickly and safely.',
    flowType: 'vtpass_direct',
    badgeText: 'Low Fee',
    accentHex: '#DC2626',
    softBg: 'bg-[#FEE2E2]',
    textHex: 'text-[#991B1B]',
    customerRefLabel: 'Betting User ID / Phone',
    customerRefPlaceholder: 'e.g. 4829104',
    customerRefHelp: 'Double-check your platform User ID before confirming.',
    quickAmounts: [500, 1000, 2000, 5000, 10000, 25000],
  },
  {
    id: 'bulk_sms',
    number: 7,
    title: 'Bulk SMS & Event Broadcasts',
    shortTitle: 'Bulk SMS',
    tagline: 'Send DND-safe SMS campaigns for businesses, schools, cooperatives, weddings & alerts.',
    flowType: 'assisted',
    badgeText: 'DND Delivery',
    accentHex: '#0891B2',
    softBg: 'bg-[#CFFAFE]',
    textHex: 'text-[#155E75]',
    customerRefLabel: 'Sender ID (max 11 chars)',
    customerRefPlaceholder: 'e.g. RUFFNECK',
    customerRefHelp: 'Name shown as the SMS sender on recipients’ phones.',
  },
  {
    id: 'cac_tax',
    number: 8,
    title: 'CAC, TIN & SMEDAN Filing',
    shortTitle: 'CAC & Tax',
    tagline: 'Register Business Names, Limited Companies, NGOs, Annual Returns, FIRS TIN & SMEDAN.',
    flowType: 'assisted',
    badgeText: 'Verified Filing',
    accentHex: '#0F172A',
    softBg: 'bg-[#E2E8F0]',
    textHex: 'text-[#0F172A]',
    customerRefLabel: 'Proposed Business / Entity Name',
    customerRefPlaceholder: 'e.g. Northern Agro Ventures',
    customerRefHelp: 'We check name availability first before filing with CAC.',
    popular: true,
  },
  {
    id: 'identity',
    number: 9,
    title: 'NIN, BVN & ID Support',
    shortTitle: 'NIN / BVN',
    tagline: 'Guidance & booking for NIN slip reprints, SIM linkage, BVN help, Passport & PVC.',
    flowType: 'assisted',
    badgeText: 'Masked & Safe',
    accentHex: '#15803D',
    softBg: 'bg-[#DCFCE7]',
    textHex: 'text-[#166534]',
    customerRefLabel: 'Tracking ID or Last 4 Digits Only',
    customerRefPlaceholder: 'e.g. last 4 digits: 4821',
    customerRefHelp: 'For your safety, NEVER type full 11-digit NIN or BVN here. Last 4 digits only.',
    sensitiveRef: true,
  },
  {
    id: 'gift_cards',
    number: 10,
    title: 'Gift Cards & Virtual USD Cards',
    shortTitle: 'Gift & USD',
    tagline: 'Swap Apple, Steam, Amazon, Google Play cards or request USD card funding for online bills.',
    flowType: 'assisted',
    badgeText: 'Live NGN Quote',
    accentHex: '#9333EA',
    softBg: 'bg-[#F3E8FF]',
    textHex: 'text-[#6B21A8]',
    customerRefLabel: 'Card Ref / Last 4 Digits Only',
    customerRefPlaceholder: 'e.g. last 4 chars: X9K2',
    customerRefHelp: 'Only the last 4 characters are stored. Verify full card privately on WhatsApp.',
    sensitiveRef: true,
    quickAmounts: [10, 25, 50, 100, 200, 500],
  },
  {
    id: 'travel_logistics',
    number: 11,
    title: 'Flights, Bus & Parcel Dispatch',
    shortTitle: 'Travel & Cargo',
    tagline: 'Request Nigerian flights, interstate bus seats (GIGM/GUO/ABC) & parcel delivery quotes.',
    flowType: 'assisted',
    badgeText: 'Nationwide',
    accentHex: '#EA580C',
    softBg: 'bg-[#FFEDD5]',
    textHex: 'text-[#9A3412]',
    customerRefLabel: 'Route (From → To & Date)',
    customerRefPlaceholder: 'e.g. Kano → Abuja · 28 Dec',
    customerRefHelp: 'Include travel/pickup city, destination, and preferred date.',
  },
  {
    id: 'bills_agency',
    number: 12,
    title: 'POS Float, School Fees & Solar',
    shortTitle: 'Agency & Bills',
    tagline: 'Request POS agent float, Remita/school fee payments, HMO renewals & solar pay-as-you-go.',
    flowType: 'assisted',
    badgeText: 'POS · Remita',
    accentHex: '#4F46E5',
    softBg: 'bg-[#E0E7FF]',
    textHex: 'text-[#3730A3]',
    customerRefLabel: 'RRR / Student ID / Device ID',
    customerRefPlaceholder: 'e.g. RRR 1234-5678-9012',
    customerRefHelp: 'Provide Remita RRR, solar device serial, HMO code, or POS agent phone.',
    quickAmounts: [5000, 10000, 25000, 50000, 100000],
  },
];

export const ESSENTIAL_CATEGORY_BY_ID: Record<EssentialCategory, EssentialServiceMeta> =
  Object.fromEntries(ESSENTIAL_CATEGORIES.map((c) => [c.id, c])) as Record<
    EssentialCategory,
    EssentialServiceMeta
  >;

export const ESSENTIAL_PROVIDERS: EssentialProvider[] = [
  // 1. Electricity (All 11 Nigerian DisCos)
  { id: 'kedco', category: 'electricity', name: 'KEDCO (Kano, Katsina, Jigawa)', shortName: 'KEDCO', vtpassServiceId: 'kano-electric', region: 'North-West', featured: true },
  { id: 'ikeja-electric', category: 'electricity', name: 'Ikeja Electric (IKEDC)', shortName: 'IKEDC', vtpassServiceId: 'ikeja-electric', region: 'Lagos', featured: true },
  { id: 'eko-electric', category: 'electricity', name: 'Eko Electric (EKEDC)', shortName: 'EKEDC', vtpassServiceId: 'eko-electric', region: 'Lagos', featured: true },
  { id: 'abuja-electric', category: 'electricity', name: 'Abuja Electric (AEDC)', shortName: 'AEDC', vtpassServiceId: 'abuja-electric', region: 'FCT / North-Central', featured: true },
  { id: 'ibadan-electric', category: 'electricity', name: 'Ibadan Electric (IBEDC)', shortName: 'IBEDC', vtpassServiceId: 'ibadan-electric', region: 'South-West' },
  { id: 'enugu-electric', category: 'electricity', name: 'Enugu Electric (EEDC)', shortName: 'EEDC', vtpassServiceId: 'enugu-electric', region: 'South-East' },
  { id: 'ph-electric', category: 'electricity', name: 'Port Harcourt Electric (PHED)', shortName: 'PHED', vtpassServiceId: 'portharcourt-electric', region: 'South-South' },
  { id: 'kaduna-electric', category: 'electricity', name: 'Kaduna Electric (KAEDCO)', shortName: 'KAEDCO', vtpassServiceId: 'kaduna-electric', region: 'North-West' },
  { id: 'jos-electric', category: 'electricity', name: 'Jos Electric (JED)', shortName: 'JED', vtpassServiceId: 'jos-electric', region: 'North-Central' },
  { id: 'benin-electric', category: 'electricity', name: 'Benin Electric (BEDC)', shortName: 'BEDC', vtpassServiceId: 'benin-electric', region: 'Edo / Delta / Ondo' },
  { id: 'yola-electric', category: 'electricity', name: 'Yola Electric (YEDC)', shortName: 'YEDC', vtpassServiceId: 'yola-electric', region: 'North-East' },

  // 2. Cable TV
  { id: 'dstv', category: 'cable_tv', name: 'DStv Nigeria', shortName: 'DStv', vtpassServiceId: 'dstv', featured: true },
  { id: 'gotv', category: 'cable_tv', name: 'GOtv Nigeria', shortName: 'GOtv', vtpassServiceId: 'gotv', featured: true },
  { id: 'startimes', category: 'cable_tv', name: 'StarTimes', shortName: 'StarTimes', vtpassServiceId: 'startimes', featured: true },
  { id: 'showmax', category: 'cable_tv', name: 'Showmax', shortName: 'Showmax', vtpassServiceId: 'showmax' },

  // 3. Airtime VTU
  { id: 'airtime-mtn', category: 'airtime', name: 'MTN Airtime', shortName: 'MTN', vtpassServiceId: 'mtn', featured: true, note: '2% instant discount' },
  { id: 'airtime-airtel', category: 'airtime', name: 'Airtel Airtime', shortName: 'Airtel', vtpassServiceId: 'airtel', featured: true, note: '2% instant discount' },
  { id: 'airtime-glo', category: 'airtime', name: 'Glo Airtime', shortName: 'Glo', vtpassServiceId: 'glo', featured: true, note: '2% instant discount' },
  { id: 'airtime-9mobile', category: 'airtime', name: '9mobile Airtime', shortName: '9mobile', vtpassServiceId: 'etisalat', note: '2% instant discount' },

  // 4. Exam e-PINs
  { id: 'waec', category: 'exam_pins', name: 'WAEC Result Checker / Reg', shortName: 'WAEC', vtpassServiceId: 'waec', featured: true },
  { id: 'jamb', category: 'exam_pins', name: 'JAMB UTME / DE e-PIN', shortName: 'JAMB', vtpassServiceId: 'jamb', featured: true },
  { id: 'neco', category: 'exam_pins', name: 'NECO Result Token', shortName: 'NECO', featured: true },
  { id: 'nabteb', category: 'exam_pins', name: 'NABTEB Scratch Card', shortName: 'NABTEB' },
  { id: 'nbais', category: 'exam_pins', name: 'NBAIS Result Checker', shortName: 'NBAIS' },

  // 5. Home & Office Broadband
  { id: 'spectranet', category: 'internet', name: 'Spectranet 4G LTE', shortName: 'Spectranet', vtpassServiceId: 'spectranet', featured: true },
  { id: 'smile', category: 'internet', name: 'Smile 4G Voice & Data', shortName: 'Smile', vtpassServiceId: 'smile-direct', featured: true },
  { id: 'mtn-5g', category: 'internet', name: 'MTN 5G / HyNetflex Router', shortName: 'MTN 5G', featured: true },
  { id: 'airtel-5g', category: 'internet', name: 'Airtel 5G SmartBox', shortName: 'Airtel 5G' },
  { id: 'starlink-ng', category: 'internet', name: 'Starlink Nigeria', shortName: 'Starlink' },

  // 6. Betting Wallet Funding
  { id: 'sportybet', category: 'betting', name: 'SportyBet', shortName: 'SportyBet', featured: true },
  { id: 'bet9ja', category: 'betting', name: 'Bet9ja', shortName: 'Bet9ja', featured: true },
  { id: '1xbet', category: 'betting', name: '1xBet', shortName: '1xBet', featured: true },
  { id: 'betking', category: 'betting', name: 'BetKing', shortName: 'BetKing' },
  { id: 'msport', category: 'betting', name: 'MSport', shortName: 'MSport' },
  { id: 'betway', category: 'betting', name: 'BetWay', shortName: 'BetWay' },

  // 7. Bulk SMS
  { id: 'sms-dnd', category: 'bulk_sms', name: 'DND-Safe Corporate Route', shortName: 'DND Route', featured: true, note: 'Reaches MTN/Airtel/Glo DND numbers' },
  { id: 'sms-standard', category: 'bulk_sms', name: 'Standard Promotional Route', shortName: 'Promo Route', featured: true, note: 'Lowest cost per unit' },
  { id: 'sms-voice', category: 'bulk_sms', name: 'Automated Voice Call Alert', shortName: 'Voice OTP' },

  // 8. CAC, TIN & SMEDAN
  { id: 'cac-bn', category: 'cac_tax', name: 'CAC Business Name (BN)', shortName: 'Business Name', featured: true },
  { id: 'cac-llc', category: 'cac_tax', name: 'CAC Private Limited (LTD)', shortName: 'Company LTD', featured: true },
  { id: 'cac-ngo', category: 'cac_tax', name: 'CAC NGO / Foundation / Club', shortName: 'NGO / Trustees' },
  { id: 'firs-tin', category: 'cac_tax', name: 'FIRS Tax ID (TIN) & TCC', shortName: 'TIN / Tax', featured: true },
  { id: 'smedan', category: 'cac_tax', name: 'SMEDAN Certificate & Returns', shortName: 'SMEDAN' },

  // 9. Identity Support
  { id: 'nin-slip', category: 'identity', name: 'NIN Slip Reprint & Download', shortName: 'NIN Slip', featured: true },
  { id: 'nin-link', category: 'identity', name: 'NIN–SIM Linkage Assist', shortName: 'NIN-SIM' },
  { id: 'bvn-help', category: 'identity', name: 'BVN Retrieval & Check Help', shortName: 'BVN Assist', featured: true },
  { id: 'passport-pvc', category: 'identity', name: 'Passport / PVC Booking Guide', shortName: 'Passport/PVC' },

  // 10. Gift Cards & Virtual USD
  { id: 'gc-apple', category: 'gift_cards', name: 'Apple / iTunes Gift Card', shortName: 'Apple', featured: true },
  { id: 'gc-steam', category: 'gift_cards', name: 'Steam Wallet Card', shortName: 'Steam', featured: true },
  { id: 'gc-amazon', category: 'gift_cards', name: 'Amazon Gift Card', shortName: 'Amazon', featured: true },
  { id: 'gc-google', category: 'gift_cards', name: 'Google Play Gift Card', shortName: 'Google Play' },
  { id: 'usd-virtual', category: 'gift_cards', name: 'Virtual USD Card Top-Up', shortName: 'USD Card', featured: true, note: 'For ads, domains, AI tools & Netflix' },

  // 11. Travel & Logistics
  { id: 'flight-ng', category: 'travel_logistics', name: 'Domestic Flights (Air Peace / Ibom / United)', shortName: 'Flights', featured: true },
  { id: 'bus-gigm', category: 'travel_logistics', name: 'Interstate Bus (GIGM / GUO / ABC)', shortName: 'Bus Tickets', featured: true },
  { id: 'parcel-cargo', category: 'travel_logistics', name: 'Same-Day & Interstate Parcel Dispatch', shortName: 'Parcel Cargo', featured: true },

  // 12. Agency, School Fees & Solar
  { id: 'pos-float', category: 'bills_agency', name: 'POS Agent Float & Settlement', shortName: 'POS Float', featured: true },
  { id: 'remita-school', category: 'bills_agency', name: 'School Fees & Remita RRR', shortName: 'Remita / Fees', featured: true },
  { id: 'solar-payg', category: 'bills_agency', name: 'Solar PAYG (Lumos / d.light / Sun King)', shortName: 'Solar Power', featured: true },
  { id: 'hmo-water', category: 'bills_agency', name: 'HMO Health Cover & Estate Bills', shortName: 'HMO / Estate' },
];

export const ESSENTIAL_PLANS: EssentialPlan[] = [
  // Cable TV: DStv
  { id: 'dstv-padi', category: 'cable_tv', providerId: 'dstv', name: 'DStv Padi', description: '45+ channels · Family basics', priceNgn: 4400, validity: '30 days', vtpassVariationCode: 'dstv-padi' },
  { id: 'dstv-yanga', category: 'cable_tv', providerId: 'dstv', name: 'DStv Yanga', description: '85+ channels · Nollywood & kids', priceNgn: 6000, validity: '30 days', vtpassVariationCode: 'dstv-yanga', popular: true },
  { id: 'dstv-confam', category: 'cable_tv', providerId: 'dstv', name: 'DStv Confam', description: '105+ channels · Entertainment & sports', priceNgn: 11000, validity: '30 days', vtpassVariationCode: 'dstv-confam', popular: true },
  { id: 'dstv-compact', category: 'cable_tv', providerId: 'dstv', name: 'DStv Compact', description: '130+ channels · Premier League football', priceNgn: 19000, validity: '30 days', vtpassVariationCode: 'dstv-compact', popular: true },
  { id: 'dstv-compact-plus', category: 'cable_tv', providerId: 'dstv', name: 'DStv Compact Plus', description: '145+ channels · Full sports & movies', priceNgn: 30000, validity: '30 days', vtpassVariationCode: 'dstv-compact-plus' },
  { id: 'dstv-premium', category: 'cable_tv', providerId: 'dstv', name: 'DStv Premium', description: '160+ channels · Every channel + HD', priceNgn: 44500, validity: '30 days', vtpassVariationCode: 'dstv-premium' },

  // Cable TV: GOtv
  { id: 'gotv-smallie', category: 'cable_tv', providerId: 'gotv', name: 'GOtv Smallie', description: '35+ essential local channels', priceNgn: 1900, validity: '30 days', vtpassVariationCode: 'gotv-smallie' },
  { id: 'gotv-jinja', category: 'cable_tv', providerId: 'gotv', name: 'GOtv Jinja', description: '45+ family & kids channels', priceNgn: 3900, validity: '30 days', vtpassVariationCode: 'gotv-jinja', popular: true },
  { id: 'gotv-jolli', category: 'cable_tv', providerId: 'gotv', name: 'GOtv Jolli', description: '65+ entertainment & sports', priceNgn: 5800, validity: '30 days', vtpassVariationCode: 'gotv-jolli', popular: true },
  { id: 'gotv-max', category: 'cable_tv', providerId: 'gotv', name: 'GOtv Max', description: '75+ top movies & football', priceNgn: 8500, validity: '30 days', vtpassVariationCode: 'gotv-max', popular: true },
  { id: 'gotv-supa', category: 'cable_tv', providerId: 'gotv', name: 'GOtv Supa', description: '80+ premium family pack', priceNgn: 11400, validity: '30 days', vtpassVariationCode: 'gotv-supa' },

  // Cable TV: StarTimes
  { id: 'startimes-nova', category: 'cable_tv', providerId: 'startimes', name: 'StarTimes Nova', description: 'Essential starter bouquet', priceNgn: 2100, validity: '30 days', vtpassVariationCode: 'nova' },
  { id: 'startimes-basic', category: 'cable_tv', providerId: 'startimes', name: 'StarTimes Basic', description: 'Family movies & local news', priceNgn: 4000, validity: '30 days', vtpassVariationCode: 'basic', popular: true },
  { id: 'startimes-smart', category: 'cable_tv', providerId: 'startimes', name: 'StarTimes Smart', description: 'Sports, movies & kids', priceNgn: 5100, validity: '30 days', vtpassVariationCode: 'smart', popular: true },
  { id: 'startimes-classic', category: 'cable_tv', providerId: 'startimes', name: 'StarTimes Classic', description: 'Full family entertainment', priceNgn: 6000, validity: '30 days', vtpassVariationCode: 'classic' },
  { id: 'startimes-super', category: 'cable_tv', providerId: 'startimes', name: 'StarTimes Super', description: 'Top tier StarTimes bouquet', priceNgn: 9800, validity: '30 days', vtpassVariationCode: 'super' },

  // Cable TV: Showmax
  { id: 'showmax-mobile', category: 'cable_tv', providerId: 'showmax', name: 'Showmax Entertainment Mobile', description: 'Stream on 1 mobile device', priceNgn: 1600, validity: '30 days', popular: true },
  { id: 'showmax-ent', category: 'cable_tv', providerId: 'showmax', name: 'Showmax Entertainment All Devices', description: 'TV, laptop & mobile HD', priceNgn: 3500, validity: '30 days' },
  { id: 'showmax-pl-mobile', category: 'cable_tv', providerId: 'showmax', name: 'Showmax Premier League Mobile', description: 'Live EPL matches on mobile', priceNgn: 3200, validity: '30 days', popular: true },

  // Exam e-PINs
  { id: 'waec-checker', category: 'exam_pins', providerId: 'waec', name: 'WAEC Result Checker e-PIN', description: 'Checks up to 5 times per candidate', priceNgn: 3900, validity: 'Single candidate', vtpassVariationCode: 'waecdirect', popular: true },
  { id: 'jamb-utme', category: 'exam_pins', providerId: 'jamb', name: 'JAMB UTME (No Mock)', description: 'Official registration e-PIN + support', priceNgn: 6800, validity: 'Current session', vtpassVariationCode: 'utme-no-mock', popular: true },
  { id: 'jamb-utme-mock', category: 'exam_pins', providerId: 'jamb', name: 'JAMB UTME (With Mock)', description: 'Registration e-PIN including mock exam', priceNgn: 8300, validity: 'Current session', vtpassVariationCode: 'utme-mock' },
  { id: 'neco-token', category: 'exam_pins', providerId: 'neco', name: 'NECO Result Verification Token', description: 'Instant SSCE result checking token', priceNgn: 1500, validity: 'Single candidate', popular: true },
  { id: 'nabteb-card', category: 'exam_pins', providerId: 'nabteb', name: 'NABTEB Result Checker Card', description: 'Instant PIN & serial number', priceNgn: 1400, validity: 'Single candidate' },
  { id: 'nbais-card', category: 'exam_pins', providerId: 'nbais', name: 'NBAIS Result Checker PIN', description: 'Arabic & Islamic studies result card', priceNgn: 1500, validity: 'Single candidate' },

  // Internet / Broadband
  { id: 'spec-10gb', category: 'internet', providerId: 'spectranet', name: 'Spectranet 10GB', description: 'Monthly LTE data bundle', priceNgn: 3500, validity: '30 days', popular: true },
  { id: 'spec-30gb', category: 'internet', providerId: 'spectranet', name: 'Spectranet 30GB', description: 'Work-from-home monthly plan', priceNgn: 7000, validity: '30 days' },
  { id: 'spec-unlim', category: 'internet', providerId: 'spectranet', name: 'Spectranet Unlimited Lite', description: 'Home & small office streaming', priceNgn: 18000, validity: '30 days' },
  { id: 'smile-20gb', category: 'internet', providerId: 'smile', name: 'Smile 20GB BumpaValue', description: 'Fast 4G LTE + voice minutes', priceNgn: 6000, validity: '30 days', popular: true },
  { id: 'smile-50gb', category: 'internet', providerId: 'smile', name: 'Smile 50GB Monthly', description: 'Family & office bundle', priceNgn: 14000, validity: '30 days' },
  { id: 'mtn-5g-100gb', category: 'internet', providerId: 'mtn-5g', name: 'MTN 5G 100GB Router', description: 'High-speed home & studio broadband', priceNgn: 20000, validity: '30 days', popular: true },
  { id: 'mtn-5g-unlim', category: 'internet', providerId: 'mtn-5g', name: 'MTN 5G Unlimited Standard', description: '30Mbps uncapped monthly', priceNgn: 30000, validity: '30 days' },
  { id: 'airtel-5g-100gb', category: 'internet', providerId: 'airtel-5g', name: 'Airtel 5G SmartBox 100GB', description: 'Router/MiFi monthly renewal', priceNgn: 20000, validity: '30 days' },
  { id: 'starlink-res', category: 'internet', providerId: 'starlink-ng', name: 'Starlink Residential Renewal', description: 'Monthly assisted USD/NGN settlement', priceNgn: 75000, validity: '30 days', popular: true },

  // Bulk SMS
  { id: 'sms-1k-dnd', category: 'bulk_sms', providerId: 'sms-dnd', name: '1,000 SMS Units (DND)', description: '₦4.50/unit · Reaches all numbers', priceNgn: 4500, unitValue: 1000, popular: true },
  { id: 'sms-5k-dnd', category: 'bulk_sms', providerId: 'sms-dnd', name: '5,000 SMS Units (DND)', description: '₦4.00/unit · Best for SMEs & schools', priceNgn: 20000, unitValue: 5000, popular: true },
  { id: 'sms-10k-dnd', category: 'bulk_sms', providerId: 'sms-dnd', name: '10,000 SMS Units (DND)', description: '₦3.60/unit · Priority delivery', priceNgn: 36000, unitValue: 10000 },
  { id: 'sms-1k-promo', category: 'bulk_sms', providerId: 'sms-standard', name: '1,000 SMS Units (Promo)', description: '₦2.90/unit · Non-DND promo route', priceNgn: 2900, unitValue: 1000 },
  { id: 'sms-5k-promo', category: 'bulk_sms', providerId: 'sms-standard', name: '5,000 SMS Units (Promo)', description: '₦2.60/unit · Bulk events & ads', priceNgn: 13000, unitValue: 5000 },
  { id: 'sms-voice-500', category: 'bulk_sms', providerId: 'sms-voice', name: '500 Voice Alert Calls', description: 'Automated audio broadcast calls', priceNgn: 9500, unitValue: 500 },

  // CAC, TIN & SMEDAN
  { id: 'cac-bn-std', category: 'cac_tax', providerId: 'cac-bn', name: 'Business Name Registration', description: 'Name search + CAC cert + status report (3–7 days)', priceNgn: 35000, validity: '3–7 working days', popular: true },
  { id: 'cac-ltd-std', category: 'cac_tax', providerId: 'cac-llc', name: 'Private Limited Company (LTD)', description: '1M share capital · Cert, MEMART & TIN (5–10 days)', priceNgn: 75000, validity: '5–10 working days', popular: true },
  { id: 'cac-ngo-std', category: 'cac_tax', providerId: 'cac-ngo', name: 'Incorporated Trustees (NGO)', description: 'Newspaper publication guidance + filing', priceNgn: 150000, validity: '2–4 weeks' },
  { id: 'firs-tin-std', category: 'cac_tax', providerId: 'firs-tin', name: 'FIRS Tax ID (TIN) Assist', description: 'Personal or corporate TIN processing help', priceNgn: 8500, validity: '24–72 hrs', popular: true },
  { id: 'smedan-std', category: 'cac_tax', providerId: 'smedan', name: 'SMEDAN Certificate Filing', description: 'MSME portal registration & PDF certificate', priceNgn: 5000, validity: 'Same day' },

  // Identity Support
  { id: 'nin-slip-std', category: 'identity', providerId: 'nin-slip', name: 'Standard / Improved NIN Slip', description: 'Official layout reprint & PDF delivery', priceNgn: 2000, validity: 'Same day', popular: true },
  { id: 'nin-slip-prem', category: 'identity', providerId: 'nin-slip', name: 'Premium Plastic ID Layout', description: 'Print-ready laminated card design', priceNgn: 3500, validity: 'Same day' },
  { id: 'nin-sim-guide', category: 'identity', providerId: 'nin-link', name: 'NIN–SIM Linkage Assist', description: 'Resolve unlinked MTN/Airtel/Glo lines', priceNgn: 1500, validity: 'Same day' },
  { id: 'bvn-retrieve', category: 'identity', providerId: 'bvn-help', name: 'BVN Retrieval / Validation Help', description: 'Guided bank/USSD recovery support', priceNgn: 2500, validity: 'Same day', popular: true },
  { id: 'passport-book', category: 'identity', providerId: 'passport-pvc', name: 'Passport / PVC Appointment Assist', description: 'Online form & scheduling guidance', priceNgn: 5000, validity: '1–2 days' },

  // Travel & Logistics
  { id: 'flight-quote', category: 'travel_logistics', providerId: 'flight-ng', name: 'Domestic Flight Booking Fee', description: 'Seat search, reservation & e-ticket support', priceNgn: 5000, validity: 'Quote confirmed before pay', popular: true },
  { id: 'bus-seat', category: 'travel_logistics', providerId: 'bus-gigm', name: 'Interstate Bus Seat Reservation', description: 'Kano · Abuja · Lagos · Kaduna · PH', priceNgn: 2500, validity: 'Fare confirmed before pay', popular: true },
  { id: 'parcel-same-day', category: 'travel_logistics', providerId: 'parcel-cargo', name: 'City Same-Day Dispatch Rider', description: 'Pickup & doorstep drop-off within city', priceNgn: 3000, validity: 'Same day' },
  { id: 'parcel-interstate', category: 'travel_logistics', providerId: 'parcel-cargo', name: 'Interstate Waybill & Cargo', description: 'Door-to-park or door-to-door Nigeria shipping', priceNgn: 6500, validity: '24–72 hrs', popular: true },
];

export const GIFT_CARD_USD_RATE_BUY = 1620; // NGN per $1 when customer buys / funds USD card
export const GIFT_CARD_USD_RATE_SELL = 1480; // NGN per $1 when customer swaps gift card to Naira

export const AIRTIME_DISCOUNT_PERCENT = 2;
export const ELECTRICITY_SERVICE_FEE_NGN = 100;
export const BETTING_SERVICE_FEE_NGN = 100;
export const AGENCY_BILL_FEE_PERCENT = 1.5;

export interface EssentialPriceBreakdown {
  baseAmountNgn: number;
  feeOrDiscountNgn: number; // positive = fee added, negative = discount saved
  totalPayableNgn: number;
  label: string;
}

export function calculateEssentialQuote(params: {
  category: EssentialCategory;
  providerId: string;
  planId?: string;
  amountNgn?: number;
  usdAmount?: number;
  cardAction?: 'buy' | 'sell';
  quantity?: number;
}): EssentialPriceBreakdown {
  const qty = Math.max(1, Math.min(20, Math.round(params.quantity || 1)));
  if (params.category === 'gift_cards') {
    const usd = Math.max(5, Math.min(2000, Math.round(params.usdAmount || 25)));
    const isSell = params.cardAction === 'sell';
    const rate = isSell ? GIFT_CARD_USD_RATE_SELL : GIFT_CARD_USD_RATE_BUY;
    const total = usd * rate;
    return {
      baseAmountNgn: total,
      feeOrDiscountNgn: 0,
      totalPayableNgn: total,
      label: isSell
        ? `Estimated Cash Payout ($${usd} × ₦${rate.toLocaleString('en-NG')})`
        : `Estimated Cost ($${usd} × ₦${rate.toLocaleString('en-NG')})`,
    };
  }

  if (params.category === 'airtime') {
    const base = Math.max(100, Math.min(200_000, Math.round(params.amountNgn || 1000)));
    const discount = -Math.round((base * AIRTIME_DISCOUNT_PERCENT) / 100);
    return {
      baseAmountNgn: base,
      feeOrDiscountNgn: discount,
      totalPayableNgn: base + discount,
      label: `You save ${AIRTIME_DISCOUNT_PERCENT}% (₦${Math.abs(discount).toLocaleString('en-NG')})`,
    };
  }

  if (params.category === 'electricity') {
    const base = Math.max(500, Math.min(500_000, Math.round(params.amountNgn || 5000)));
    return {
      baseAmountNgn: base,
      feeOrDiscountNgn: ELECTRICITY_SERVICE_FEE_NGN,
      totalPayableNgn: base + ELECTRICITY_SERVICE_FEE_NGN,
      label: `Includes ₦${ELECTRICITY_SERVICE_FEE_NGN} convenience fee`,
    };
  }

  if (params.category === 'betting') {
    const base = Math.max(100, Math.min(500_000, Math.round(params.amountNgn || 1000)));
    return {
      baseAmountNgn: base,
      feeOrDiscountNgn: BETTING_SERVICE_FEE_NGN,
      totalPayableNgn: base + BETTING_SERVICE_FEE_NGN,
      label: `Includes ₦${BETTING_SERVICE_FEE_NGN} processing fee`,
    };
  }

  if (params.category === 'bills_agency') {
    const base = Math.max(500, Math.min(1_000_000, Math.round(params.amountNgn || 5000)));
    const fee = Math.min(1500, Math.max(100, Math.round((base * AGENCY_BILL_FEE_PERCENT) / 100)));
    return {
      baseAmountNgn: base,
      feeOrDiscountNgn: fee,
      totalPayableNgn: base + fee,
      label: `${AGENCY_BILL_FEE_PERCENT}% handling fee (capped at ₦1,500)`,
    };
  }

  // Fixed-plan services (cable, exam_pins, internet, bulk_sms, cac_tax, identity, travel_logistics)
  const plan = ESSENTIAL_PLANS.find(
    (p) => p.id === params.planId && p.category === params.category,
  );
  const unitPrice = plan ? plan.priceNgn : Math.max(500, Math.round(params.amountNgn || 1000));
  const base = unitPrice * qty;
  return {
    baseAmountNgn: base,
    feeOrDiscountNgn: 0,
    totalPayableNgn: base,
    label: qty > 1 ? `${qty} × ₦${unitPrice.toLocaleString('en-NG')}` : 'Standard package rate',
  };
}

export function maskSensitiveRef(raw: string): string {
  const cleaned = (raw || '').replace(/\s+/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) return cleaned;
  return `****-${cleaned.slice(-4)}`;
}

export function calculateSmsUnits(text: string): { chars: number; pages: number } {
  const chars = (text || '').length;
  if (chars === 0) return { chars: 0, pages: 0 };
  const pages = chars <= 160 ? 1 : Math.ceil(chars / 153);
  return { chars, pages };
}
