import crypto from 'node:crypto';
import { z } from 'zod';
import {
  calculateEssentialQuote,
  ESSENTIAL_CATEGORY_BY_ID,
  ESSENTIAL_PLANS,
  ESSENTIAL_PROVIDERS,
  maskSensitiveRef,
  type EssentialCategory,
} from '../src/essentialsCatalog.ts';
import { isValidNigerianPhone, normalizeNigerianPhone } from '../src/telecomCatalog.ts';
import { buildVtpassRequestId } from './telecom.ts';

const ESSENTIAL_CATEGORY_VALUES = [
  'electricity',
  'cable_tv',
  'airtime',
  'exam_pins',
  'internet',
  'betting',
  'bulk_sms',
  'cac_tax',
  'identity',
  'gift_cards',
  'travel_logistics',
  'bills_agency',
] as const;

export const EssentialVerifySchema = z.object({
  category: z.enum(['electricity', 'cable_tv', 'internet']),
  providerId: z.string().min(2).max(60),
  customerRef: z.string().min(5).max(32),
  meterType: z.enum(['prepaid', 'postpaid']).optional().default('prepaid'),
});

export const EssentialPrepareSchema = z.object({
  category: z.enum(ESSENTIAL_CATEGORY_VALUES),
  providerId: z.string().min(2).max(60),
  planId: z.string().max(80).optional().default(''),
  customerRef: z.string().min(2).max(160),
  meterType: z.enum(['prepaid', 'postpaid']).optional().default('prepaid'),
  amountNgn: z.number().min(100).max(1_000_000).optional(),
  usdAmount: z.number().min(5).max(2000).optional(),
  cardAction: z.enum(['buy', 'sell']).optional().default('buy'),
  quantity: z.number().int().min(1).max(20).optional().default(1),
  recipientPhone: z.string().max(25).optional().default(''),
  notes: z.string().max(500).optional().default(''),
});

const ALLOWED_VTPASS_HOSTS = new Set([
  'vtpass.com',
  'api-service.vtpass.com',
  'sandbox.vtpass.com',
]);

function getVtpassBaseUrl(): string {
  const raw = (process.env['VTPASS_BASE_URL'] || 'https://vtpass.com/api').replace(/\/+$/, '');
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' && ALLOWED_VTPASS_HOSTS.has(parsed.hostname.toLowerCase())) {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Fall back to official endpoint
  }
  return 'https://vtpass.com/api';
}

function getVtpassCredentials() {
  const apiKey = process.env['VTPASS_API_KEY'];
  const publicKey = process.env['VTPASS_PUBLIC_KEY'];
  const secretKey = process.env['VTPASS_SECRET_KEY'];
  if (!apiKey || !publicKey || !secretKey) return null;
  return { apiKey, publicKey, secretKey };
}

export async function verifyEssentialCustomerRef(input: z.infer<typeof EssentialVerifySchema>) {
  const provider = ESSENTIAL_PROVIDERS.find(
    (p) => p.id === input.providerId && p.category === input.category,
  );
  if (!provider) {
    throw new Error('Selected provider is not supported.');
  }
  const cleanRef = input.customerRef.replace(/[^a-zA-Z0-9\-]/g, '').slice(0, 32);
  if (cleanRef.length < 5) {
    throw new Error('Enter a valid meter, smartcard, or account ID.');
  }

  const creds = getVtpassCredentials();
  if (!creds || !provider.vtpassServiceId) {
    return {
      configured: false as const,
      message:
        'Live meter/smartcard lookup connects once VTpass keys are added in Settings → Secrets. You can still submit your order safely right now.',
    };
  }

  const resp = await fetch(`${getVtpassBaseUrl()}/merchant-verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': creds.apiKey,
      'secret-key': creds.secretKey,
    },
    body: JSON.stringify({
      billersCode: cleanRef,
      serviceID: provider.vtpassServiceId,
      type: input.category === 'electricity' ? input.meterType : undefined,
    }),
  });

  const payload = (await resp.json().catch(() => ({}))) as {
    code?: string;
    content?: {
      Customer_Name?: string;
      Address?: string;
      WrongBillersCode?: boolean;
      error?: string;
    };
  };

  if (!resp.ok || payload.content?.WrongBillersCode || payload.content?.error) {
    throw new Error(
      payload.content?.error || 'Could not verify that meter or smartcard number. Please re-check.',
    );
  }

  return {
    configured: true as const,
    customerName: payload.content?.Customer_Name || 'Verified Customer',
    address: payload.content?.Address || '',
  };
}

export async function prepareOrVendEssentialOrder(input: z.infer<typeof EssentialPrepareSchema>) {
  const categoryMeta = ESSENTIAL_CATEGORY_BY_ID[input.category as EssentialCategory];
  const provider = ESSENTIAL_PROVIDERS.find(
    (p) => p.id === input.providerId && p.category === input.category,
  );
  if (!provider) {
    throw new Error('Selected provider does not match the chosen service category.');
  }

  const plan = input.planId
    ? ESSENTIAL_PLANS.find(
        (p) =>
          p.id === input.planId &&
          p.category === input.category &&
          p.providerId === input.providerId,
      )
    : undefined;

  if (
    ['cable_tv', 'exam_pins', 'internet', 'bulk_sms', 'cac_tax', 'identity', 'travel_logistics'].includes(
      input.category,
    ) &&
    !plan
  ) {
    throw new Error('Please select a valid package/plan for this service.');
  }

  let safeCustomerRef = input.customerRef.trim();
  if (input.category === 'airtime') {
    if (!isValidNigerianPhone(safeCustomerRef)) {
      throw new Error('Enter a valid 11-digit Nigerian phone number (e.g. 08031234567).');
    }
    safeCustomerRef = normalizeNigerianPhone(safeCustomerRef);
  } else if (categoryMeta.sensitiveRef) {
    // Never retain full NIN/BVN or gift card codes — last 4 chars only.
    safeCustomerRef = maskSensitiveRef(safeCustomerRef);
  }

  const breakdown = calculateEssentialQuote({
    category: input.category,
    providerId: provider.id,
    planId: plan?.id,
    amountNgn: input.amountNgn,
    usdAmount: input.usdAmount,
    cardAction: input.cardAction,
    quantity: input.quantity,
  });

  const cleanPhone = input.recipientPhone
    ? isValidNigerianPhone(input.recipientPhone)
      ? normalizeNigerianPhone(input.recipientPhone)
      : ''
    : input.category === 'airtime'
      ? safeCustomerRef
      : '';

  const refCode = `RNE-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const planTitle = plan
    ? input.quantity > 1
      ? `${plan.name} × ${input.quantity}`
      : plan.name
    : input.category === 'electricity'
      ? `${provider.shortName} ${input.meterType === 'postpaid' ? 'Postpaid' : 'Prepaid'} Meter`
      : input.category === 'gift_cards'
        ? `${provider.shortName} (${input.cardAction === 'sell' ? 'Swap to Naira' : 'Buy / Fund'}) $${Math.round(input.usdAmount || 25)}`
        : input.category === 'airtime'
          ? `${provider.shortName} Airtime Top-Up`
          : input.category === 'betting'
            ? `${provider.shortName} Wallet Deposit`
            : `${provider.shortName} Request`;

  const baseOrder = {
    refCode,
    category: input.category,
    providerId: provider.id,
    providerName: provider.name,
    planId: plan?.id || '',
    planName: planTitle.slice(0, 120),
    customerRef: safeCustomerRef.slice(0, 140),
    recipientPhone: cleanPhone,
    amountNgn: Math.round(breakdown.baseAmountNgn),
    feeOrDiscountNgn: Math.round(breakdown.feeOrDiscountNgn),
    totalNgn: Math.round(breakdown.totalPayableNgn),
    paymentMethod: process.env['PAYSTACK_SECRET_KEY'] ? ('paystack' as const) : ('whatsapp' as const),
    providerRef: '',
    tokenCode: '',
    notes: input.notes.trim().slice(0, 480),
  };

  // Attempt live VTpass vending only when direct provider + API keys exist
  const creds = getVtpassCredentials();
  const canVendDirect =
    creds &&
    provider.vtpassServiceId &&
    ['electricity', 'cable_tv', 'airtime', 'exam_pins', 'internet'].includes(input.category);

  if (!canVendDirect) {
    return {
      configured: false as const,
      order: {
        ...baseOrder,
        status: 'pending_payment' as const,
      },
      message:
        categoryMeta.flowType === 'vtpass_direct'
          ? 'Order saved! Instant auto-delivery connects once VTpass keys are added in Settings → Secrets. You can pay via Paystack or confirm on WhatsApp now.'
          : 'Request saved! Confirm payment or final quote directly on WhatsApp for fast completion.',
    };
  }

  const requestId = buildVtpassRequestId();
  const bodyPayload: Record<string, unknown> = {
    request_id: requestId,
    serviceID: provider.vtpassServiceId,
    billersCode: safeCustomerRef,
    amount: Math.round(breakdown.baseAmountNgn),
    phone: cleanPhone || '08033807856',
  };
  if (input.category === 'electricity') {
    bodyPayload.variation_code = input.meterType;
  } else if (plan?.vtpassVariationCode) {
    bodyPayload.variation_code = plan.vtpassVariationCode;
  }
  if (input.category === 'exam_pins') {
    bodyPayload.quantity = input.quantity;
  }

  const resp = await fetch(`${getVtpassBaseUrl()}/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': creds.apiKey,
      'secret-key': creds.secretKey,
    },
    body: JSON.stringify(bodyPayload),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    code?: string;
    response_description?: string;
    purchased_code?: string;
    mainToken?: string;
    content?: { transactions?: { status?: string; transactionId?: string } };
  };

  if (!resp.ok || (data.code && data.code !== '000' && data.code !== '099')) {
    throw new Error(data.response_description || `Provider request failed (HTTP ${resp.status}).`);
  }

  const providerStatus = data.content?.transactions?.status || 'delivered';
  const tokenCode = (data.mainToken || data.purchased_code || '').toString().slice(0, 120);

  return {
    configured: true as const,
    order: {
      ...baseOrder,
      providerRef: data.content?.transactions?.transactionId || requestId,
      tokenCode,
      status: providerStatus === 'delivered' ? ('completed' as const) : ('processing' as const),
    },
    message: data.response_description || 'Order completed successfully.',
  };
}
