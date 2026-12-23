export type TelecomNetwork = 'mtn' | 'airtel' | 'glo' | '9mobile';
export type AirtimeExchangeMethod = 'recharge_pin' | 'airtime_transfer';
export type DataPlanCategory = 'sme' | 'gifting' | 'weekly' | 'monthly' | 'mega';

export interface NetworkInfo {
  id: TelecomNetwork;
  name: string;
  shortName: string;
  featured: boolean;
  accentHex: string;
  badgeBg: string;
  badgeText: string;
  ringHex: string;
  transferUssd: string;
  dataBalanceUssd: string;
  airtimeBalanceUssd: string;
  baseFeePercent: number; // Applied at the ₦5,000–₦19,900 Plus tier
  tagline: string;
}

export const NIGERIAN_NETWORKS: NetworkInfo[] = [
  {
    id: 'mtn',
    name: 'MTN Nigeria',
    shortName: 'MTN',
    featured: true,
    accentHex: '#EAB308',
    badgeBg: 'bg-[#FEF9C3]',
    badgeText: 'text-[#854D0E]',
    ringHex: '#FACC15',
    transferUssd: '*321#',
    dataBalanceUssd: '*323#',
    airtimeBalanceUssd: '*310#',
    baseFeePercent: 14,
    tagline: 'Fastest payout · Highest rate',
  },
  {
    id: 'airtel',
    name: 'Airtel Nigeria',
    shortName: 'Airtel',
    featured: true,
    accentHex: '#DC2626',
    badgeBg: 'bg-[#FEE2E2]',
    badgeText: 'text-[#991B1B]',
    ringHex: '#EF4444',
    transferUssd: '*312#',
    dataBalanceUssd: '*323#',
    airtimeBalanceUssd: '*310#',
    baseFeePercent: 16,
    tagline: 'Instant cash & CG data',
  },
  {
    id: 'glo',
    name: 'Globacom (Glo)',
    shortName: 'Glo',
    featured: true,
    accentHex: '#16A34A',
    badgeBg: 'bg-[#DCFCE7]',
    badgeText: 'text-[#166534]',
    ringHex: '#22C55E',
    transferUssd: '*312#',
    dataBalanceUssd: '*323#',
    airtimeBalanceUssd: '*310#',
    baseFeePercent: 21,
    tagline: 'Mega data value plans',
  },
  {
    id: '9mobile',
    name: '9mobile',
    shortName: '9mobile',
    featured: false,
    accentHex: '#0F766E',
    badgeBg: 'bg-[#CCFBF1]',
    badgeText: 'text-[#115E59]',
    ringHex: '#14B8A6',
    transferUssd: '*223#',
    dataBalanceUssd: '*323#',
    airtimeBalanceUssd: '*310#',
    baseFeePercent: 24,
    tagline: 'Also supported',
  },
];

export const NETWORK_BY_ID: Record<TelecomNetwork, NetworkInfo> = Object.fromEntries(
  NIGERIAN_NETWORKS.map((n) => [n.id, n]),
) as Record<TelecomNetwork, NetworkInfo>;

export interface AirtimeRateTier {
  id: string;
  label: string;
  minNgn: number;
  maxNgn: number | null;
  feeDeltaPct: number; // Added to network baseFeePercent
  rangeLabel: string;
  note: string;
}

export const AIRTIME_RATE_TIERS: AirtimeRateTier[] = [
  {
    id: 'starter',
    label: 'Starter',
    minNgn: 100,
    maxNgn: 999,
    feeDeltaPct: 4,
    rangeLabel: '₦100 – ₦999',
    note: 'Small card top-up conversions',
  },
  {
    id: 'standard',
    label: 'Standard',
    minNgn: 1000,
    maxNgn: 4999,
    feeDeltaPct: 2,
    rangeLabel: '₦1,000 – ₦4,999',
    note: 'Everyday quick cash-outs',
  },
  {
    id: 'plus',
    label: 'Plus',
    minNgn: 5000,
    maxNgn: 19999,
    feeDeltaPct: 0,
    rangeLabel: '₦5,000 – ₦19,999',
    note: 'Better rate for medium amounts',
  },
  {
    id: 'silver',
    label: 'Silver',
    minNgn: 20000,
    maxNgn: 49999,
    feeDeltaPct: -2,
    rangeLabel: '₦20,000 – ₦49,999',
    note: 'Discounted fee cut-off',
  },
  {
    id: 'vip',
    label: 'VIP Bulk',
    minNgn: 50000,
    maxNgn: null,
    feeDeltaPct: -4,
    rangeLabel: '₦50,000+',
    note: 'Best payout percentage',
  },
];

export interface AirtimeCashQuote {
  network: TelecomNetwork;
  amountNgn: number;
  tierId: string;
  tierLabel: string;
  tierRangeLabel: string;
  feePercent: number;
  payoutPercent: number;
  feeAmountNgn: number;
  payoutAmountNgn: number;
}

export function getRateTierForAmount(amountNgn: number): AirtimeRateTier {
  const amt = Math.max(100, Math.round(amountNgn));
  for (const tier of AIRTIME_RATE_TIERS) {
    if (amt >= tier.minNgn && (tier.maxNgn === null || amt <= tier.maxNgn)) {
      return tier;
    }
  }
  return AIRTIME_RATE_TIERS[0];
}

export function calculateAirtimeCashQuote(
  network: TelecomNetwork,
  rawAmountNgn: number,
): AirtimeCashQuote {
  const amountNgn = Math.max(100, Math.min(500_000, Math.round(rawAmountNgn || 0)));
  const info = NETWORK_BY_ID[network] || NETWORK_BY_ID.mtn;
  const tier = getRateTierForAmount(amountNgn);
  const feePercent = Math.max(5, Math.min(40, info.baseFeePercent + tier.feeDeltaPct));
  const payoutPercent = 100 - feePercent;
  const feeAmountNgn = Math.round((amountNgn * feePercent) / 100);
  const payoutAmountNgn = amountNgn - feeAmountNgn;
  return {
    network: info.id,
    amountNgn,
    tierId: tier.id,
    tierLabel: tier.label,
    tierRangeLabel: tier.rangeLabel,
    feePercent,
    payoutPercent,
    feeAmountNgn,
    payoutAmountNgn,
  };
}

export interface DataPlan {
  id: string;
  network: TelecomNetwork;
  name: string;
  sizeLabel: string;
  validity: string;
  category: DataPlanCategory;
  categoryLabel: string;
  priceNgn: number;
  vtpassVariationCode: string;
  vtpassServiceId: string;
  popular?: boolean;
}

export const DATA_PLANS: DataPlan[] = [
  // MTN Nigeria
  { id: 'mtn-500mb-sme', network: 'mtn', name: 'MTN 500MB SME', sizeLabel: '500MB', validity: '30 days', category: 'sme', categoryLabel: 'SME', priceNgn: 190, vtpassServiceId: 'mtn-data', vtpassVariationCode: 'mtn-10mb-100' },
  { id: 'mtn-1gb-sme', network: 'mtn', name: 'MTN 1GB SME', sizeLabel: '1GB', validity: '30 days', category: 'sme', categoryLabel: 'SME', priceNgn: 320, vtpassServiceId: 'mtn-data', vtpassVariationCode: 'mtn-100mb-1000', popular: true },
  { id: 'mtn-2gb-sme', network: 'mtn', name: 'MTN 2GB SME', sizeLabel: '2GB', validity: '30 days', category: 'sme', categoryLabel: 'SME', priceNgn: 630, vtpassServiceId: 'mtn-data', vtpassVariationCode: 'mtn-500mb-2000', popular: true },
  { id: 'mtn-3gb-sme', network: 'mtn', name: 'MTN 3GB SME', sizeLabel: '3GB', validity: '30 days', category: 'sme', categoryLabel: 'SME', priceNgn: 940, vtpassServiceId: 'mtn-data', vtpassVariationCode: 'mtn-20hrs-1500' },
  { id: 'mtn-5gb-sme', network: 'mtn', name: 'MTN 5GB SME', sizeLabel: '5GB', validity: '30 days', category: 'sme', categoryLabel: 'SME', priceNgn: 1550, vtpassServiceId: 'mtn-data', vtpassVariationCode: 'mtn-3gb-1500', popular: true },
  { id: 'mtn-10gb-sme', network: 'mtn', name: 'MTN 10GB SME', sizeLabel: '10GB', validity: '30 days', category: 'sme', categoryLabel: 'SME', priceNgn: 2950, vtpassServiceId: 'mtn-data', vtpassVariationCode: 'mtn-data-3000' },
  { id: 'mtn-1.5gb-wk', network: 'mtn', name: 'MTN 1.5GB Weekly', sizeLabel: '1.5GB', validity: '7 days', category: 'weekly', categoryLabel: 'Weekly', priceNgn: 600, vtpassServiceId: 'mtn-data', vtpassVariationCode: 'mtn-1gb-600' },
  { id: 'mtn-6gb-wk', network: 'mtn', name: 'MTN 6GB Weekly', sizeLabel: '6GB', validity: '7 days', category: 'weekly', categoryLabel: 'Weekly', priceNgn: 1500, vtpassServiceId: 'mtn-data', vtpassVariationCode: 'mtn-6gb-1500' },
  { id: 'mtn-20gb-mo', network: 'mtn', name: 'MTN 20GB Monthly', sizeLabel: '20GB', validity: '30 days', category: 'monthly', categoryLabel: 'Monthly', priceNgn: 5600, vtpassServiceId: 'mtn-data', vtpassVariationCode: 'mtn-20gb-5500' },
  { id: 'mtn-40gb-mega', network: 'mtn', name: 'MTN 40GB Mega', sizeLabel: '40GB', validity: '30 days', category: 'mega', categoryLabel: 'Mega', priceNgn: 10800, vtpassServiceId: 'mtn-data', vtpassVariationCode: 'mtn-40gb-10000' },

  // Airtel Nigeria
  { id: 'airtel-500mb-cg', network: 'airtel', name: 'Airtel 500MB CG', sizeLabel: '500MB', validity: '30 days', category: 'sme', categoryLabel: 'Corporate', priceNgn: 200, vtpassServiceId: 'airtel-data', vtpassVariationCode: 'airt-500' },
  { id: 'airtel-1gb-cg', network: 'airtel', name: 'Airtel 1GB CG', sizeLabel: '1GB', validity: '30 days', category: 'sme', categoryLabel: 'Corporate', priceNgn: 350, vtpassServiceId: 'airtel-data', vtpassVariationCode: 'airt-500', popular: true },
  { id: 'airtel-2gb-cg', network: 'airtel', name: 'Airtel 2GB CG', sizeLabel: '2GB', validity: '30 days', category: 'sme', categoryLabel: 'Corporate', priceNgn: 680, vtpassServiceId: 'airtel-data', vtpassVariationCode: 'airt-1000', popular: true },
  { id: 'airtel-5gb-cg', network: 'airtel', name: 'Airtel 5GB CG', sizeLabel: '5GB', validity: '30 days', category: 'sme', categoryLabel: 'Corporate', priceNgn: 1650, vtpassServiceId: 'airtel-data', vtpassVariationCode: 'airt-1500', popular: true },
  { id: 'airtel-10gb-cg', network: 'airtel', name: 'Airtel 10GB CG', sizeLabel: '10GB', validity: '30 days', category: 'monthly', categoryLabel: 'Monthly', priceNgn: 3150, vtpassServiceId: 'airtel-data', vtpassVariationCode: 'airt-3000' },
  { id: 'airtel-1.5gb-wk', network: 'airtel', name: 'Airtel 1.5GB Weekly', sizeLabel: '1.5GB', validity: '7 days', category: 'weekly', categoryLabel: 'Weekly', priceNgn: 650, vtpassServiceId: 'airtel-data', vtpassVariationCode: 'airt-500' },
  { id: 'airtel-15gb-mo', network: 'airtel', name: 'Airtel 15GB Monthly', sizeLabel: '15GB', validity: '30 days', category: 'monthly', categoryLabel: 'Monthly', priceNgn: 4600, vtpassServiceId: 'airtel-data', vtpassVariationCode: 'airt-4000' },
  { id: 'airtel-30gb-mega', network: 'airtel', name: 'Airtel 30GB Mega', sizeLabel: '30GB', validity: '30 days', category: 'mega', categoryLabel: 'Mega', priceNgn: 8200, vtpassServiceId: 'airtel-data', vtpassVariationCode: 'airt-8000' },

  // Globacom (Glo)
  { id: 'glo-500mb-cg', network: 'glo', name: 'Glo 500MB CG', sizeLabel: '500MB', validity: '30 days', category: 'sme', categoryLabel: 'Corporate', priceNgn: 180, vtpassServiceId: 'glo-data', vtpassVariationCode: 'glo500' },
  { id: 'glo-1gb-cg', network: 'glo', name: 'Glo 1GB CG', sizeLabel: '1GB', validity: '30 days', category: 'sme', categoryLabel: 'Corporate', priceNgn: 300, vtpassServiceId: 'glo-data', vtpassVariationCode: 'glo1000', popular: true },
  { id: 'glo-2gb-cg', network: 'glo', name: 'Glo 2GB CG', sizeLabel: '2GB', validity: '30 days', category: 'sme', categoryLabel: 'Corporate', priceNgn: 590, vtpassServiceId: 'glo-data', vtpassVariationCode: 'glo1000', popular: true },
  { id: 'glo-3gb-cg', network: 'glo', name: 'Glo 3GB CG', sizeLabel: '3GB', validity: '30 days', category: 'sme', categoryLabel: 'Corporate', priceNgn: 880, vtpassServiceId: 'glo-data', vtpassVariationCode: 'glo2000' },
  { id: 'glo-5gb-cg', network: 'glo', name: 'Glo 5GB CG', sizeLabel: '5GB', validity: '30 days', category: 'sme', categoryLabel: 'Corporate', priceNgn: 1450, vtpassServiceId: 'glo-data', vtpassVariationCode: 'glo2500', popular: true },
  { id: 'glo-10gb-mo', network: 'glo', name: 'Glo 10GB Monthly', sizeLabel: '10GB', validity: '30 days', category: 'monthly', categoryLabel: 'Monthly', priceNgn: 2800, vtpassServiceId: 'glo-data', vtpassVariationCode: 'glo3000' },
  { id: 'glo-7gb-wk', network: 'glo', name: 'Glo 7GB Weekly', sizeLabel: '7GB', validity: '7 days', category: 'weekly', categoryLabel: 'Weekly', priceNgn: 1600, vtpassServiceId: 'glo-data', vtpassVariationCode: 'glo1500' },
  { id: 'glo-29gb-mega', network: 'glo', name: 'Glo 29.5GB Mega', sizeLabel: '29.5GB', validity: '30 days', category: 'mega', categoryLabel: 'Mega', priceNgn: 7900, vtpassServiceId: 'glo-data', vtpassVariationCode: 'glo8000' },

  // 9mobile
  { id: '9mobile-1gb-sme', network: '9mobile', name: '9mobile 1GB SME', sizeLabel: '1GB', validity: '30 days', category: 'sme', categoryLabel: 'SME', priceNgn: 290, vtpassServiceId: 'etisalat-data', vtpassVariationCode: 'eti-500', popular: true },
  { id: '9mobile-2gb-sme', network: '9mobile', name: '9mobile 2GB SME', sizeLabel: '2GB', validity: '30 days', category: 'sme', categoryLabel: 'SME', priceNgn: 580, vtpassServiceId: 'etisalat-data', vtpassVariationCode: 'eti-1000' },
  { id: '9mobile-5gb-sme', network: '9mobile', name: '9mobile 5GB SME', sizeLabel: '5GB', validity: '30 days', category: 'monthly', categoryLabel: 'Monthly', priceNgn: 1400, vtpassServiceId: 'etisalat-data', vtpassVariationCode: 'eti-2000' },
  { id: '9mobile-10gb-mega', network: '9mobile', name: '9mobile 10GB Mega', sizeLabel: '10GB', validity: '30 days', category: 'mega', categoryLabel: 'Mega', priceNgn: 2750, vtpassServiceId: 'etisalat-data', vtpassVariationCode: 'eti-4000' },
];

export interface NigerianBank {
  code: string;
  name: string;
}

export const NIGERIAN_BANKS: NigerianBank[] = [
  { code: '044', name: 'Access Bank' },
  { code: '050', name: 'Ecobank Nigeria' },
  { code: '070', name: 'Fidelity Bank' },
  { code: '011', name: 'First Bank of Nigeria' },
  { code: '214', name: 'First City Monument Bank (FCMB)' },
  { code: '058', name: 'Guaranty Trust Bank (GTBank)' },
  { code: '301', name: 'Jaiz Bank' },
  { code: '082', name: 'Keystone Bank' },
  { code: '50211', name: 'Kuda Bank' },
  { code: '50515', name: 'Moniepoint Microfinance Bank' },
  { code: '999992', name: 'OPay Digital Services' },
  { code: '999991', name: 'PalmPay' },
  { code: '076', name: 'Polaris Bank' },
  { code: '101', name: 'Providus Bank' },
  { code: '221', name: 'Stanbic IBTC Bank' },
  { code: '232', name: 'Sterling Bank' },
  { code: '302', name: 'TAJ Bank' },
  { code: '032', name: 'Union Bank of Nigeria' },
  { code: '033', name: 'United Bank for Africa (UBA)' },
  { code: '215', name: 'Unity Bank' },
  { code: '035', name: 'Wema Bank / ALAT' },
  { code: '057', name: 'Zenith Bank' },
  { code: '565', name: 'Carbon' },
  { code: '51318', name: 'FairMoney MFB' },
];

const PREFIX_MAP: Record<string, TelecomNetwork> = {
  // MTN
  '0803': 'mtn', '0806': 'mtn', '0703': 'mtn', '0706': 'mtn',
  '0813': 'mtn', '0816': 'mtn', '0810': 'mtn', '0814': 'mtn',
  '0903': 'mtn', '0906': 'mtn', '0913': 'mtn', '0916': 'mtn',
  '0702': 'mtn', '0704': 'mtn', '0707': 'mtn',
  // Airtel
  '0802': 'airtel', '0808': 'airtel', '0708': 'airtel', '0812': 'airtel',
  '0701': 'airtel', '0902': 'airtel', '0901': 'airtel', '0904': 'airtel',
  '0907': 'airtel', '0912': 'airtel', '0911': 'airtel',
  // Glo
  '0805': 'glo', '0807': 'glo', '0705': 'glo', '0815': 'glo',
  '0811': 'glo', '0905': 'glo', '0915': 'glo',
  // 9mobile
  '0809': '9mobile', '0818': '9mobile', '0817': '9mobile', '0909': '9mobile', '0908': '9mobile',
};

export function normalizeNigerianPhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.startsWith('234') && digits.length >= 13) {
    return `0${digits.slice(3, 13)}`;
  }
  if (digits.length === 10 && !digits.startsWith('0')) {
    return `0${digits}`;
  }
  return digits.slice(0, 11);
}

export function isValidNigerianPhone(raw: string): boolean {
  const norm = normalizeNigerianPhone(raw);
  return /^0[789][01]\d{8}$/.test(norm);
}

export function detectNigerianNetwork(raw: string): TelecomNetwork | null {
  const norm = normalizeNigerianPhone(raw);
  if (norm.length < 4) return null;
  return PREFIX_MAP[norm.slice(0, 4)] || null;
}

export function maskSinglePin(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length <= 4) return '****';
  const tail = digits.slice(-4);
  return `****-****-****-${tail}`;
}

export function maskRechargePins(rawPins: string): { masked: string; count: number } {
  const parts = (rawPins || '')
    .split(/[\n,;]+/)
    .map((p) => p.trim())
    .filter((p) => p.replace(/\D/g, '').length >= 10);
  if (parts.length === 0) return { masked: '', count: 0 };
  return {
    masked: parts.slice(0, 10).map(maskSinglePin).join(', '),
    count: Math.min(parts.length, 10),
  };
}

export function formatNgn(amount: number): string {
  return `₦${Math.round(amount || 0).toLocaleString('en-NG')}`;
}
