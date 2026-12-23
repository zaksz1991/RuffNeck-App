import crypto from 'node:crypto';
import { z } from 'zod';
import {
  calculateAirtimeCashQuote,
  DATA_PLANS,
  isValidNigerianPhone,
  maskRechargePins,
  normalizeNigerianPhone,
  NIGERIAN_BANKS,
  type TelecomNetwork,
} from '../src/telecomCatalog.ts';

export const AirtimeQuoteSchema = z.object({
  network: z.enum(['mtn', 'airtel', 'glo', '9mobile']),
  amountNgn: z.number().min(100).max(500_000),
});

export const AirtimeOrderPrepareSchema = z.object({
  network: z.enum(['mtn', 'airtel', 'glo', '9mobile']),
  exchangeMethod: z.enum(['recharge_pin', 'airtime_transfer']),
  amountNgn: z.number().min(100).max(500_000),
  rawPins: z.string().max(1000).optional().default(''),
  senderPhone: z.string().max(25).optional().default(''),
  bankCode: z.string().min(2).max(16),
  accountNumber: z.string().regex(/^\d{10}$/, 'Account number must be exactly 10 digits.'),
  accountName: z.string().min(2).max(140),
});

export const VerifyBankSchema = z.object({
  bankCode: z.string().min(2).max(16),
  accountNumber: z.string().regex(/^\d{10}$/, 'Account number must be exactly 10 digits.'),
});

export const DataOrderPurchaseSchema = z.object({
  planId: z.string().min(2).max(60),
  recipientPhone: z.string().min(10).max(20),
  network: z.enum(['mtn', 'airtel', 'glo', '9mobile']).optional(),
  customerEmail: z.string().email().max(200).optional(),
});

export function isVtpassConfigured(): boolean {
  return Boolean(
    process.env['VTPASS_API_KEY'] &&
      process.env['VTPASS_PUBLIC_KEY'] &&
      process.env['VTPASS_SECRET_KEY'],
  );
}

export function buildServerAirtimeOrder(input: z.infer<typeof AirtimeOrderPrepareSchema>) {
  const quote = calculateAirtimeCashQuote(input.network as TelecomNetwork, input.amountNgn);
  const bank = NIGERIAN_BANKS.find((b) => b.code === input.bankCode);
  if (!bank) {
    throw new Error('Selected bank is not supported.');
  }

  let maskedPins = '';
  let pinCount = 0;
  if (input.exchangeMethod === 'recharge_pin') {
    const res = maskRechargePins(input.rawPins);
    if (res.count === 0) {
      throw new Error('Enter at least one valid recharge card PIN (10+ digits).');
    }
    maskedPins = res.masked;
    pinCount = res.count;
  }

  let cleanSenderPhone = '';
  if (input.senderPhone) {
    if (!isValidNigerianPhone(input.senderPhone)) {
      throw new Error('Please enter a valid 11-digit Nigerian phone number.');
    }
    cleanSenderPhone = normalizeNigerianPhone(input.senderPhone);
  } else if (input.exchangeMethod === 'airtime_transfer') {
    throw new Error('Enter the phone number you are transferring airtime from.');
  }

  const refCode = `RNC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  return {
    refCode,
    network: quote.network,
    exchangeMethod: input.exchangeMethod,
    amountNgn: quote.amountNgn,
    tierLabel: quote.tierLabel,
    feePercent: quote.feePercent,
    feeAmountNgn: quote.feeAmountNgn,
    payoutAmountNgn: quote.payoutAmountNgn,
    maskedPins,
    pinCount,
    senderPhone: cleanSenderPhone,
    bankCode: bank.code,
    bankName: bank.name,
    accountNumber: input.accountNumber,
    accountName: input.accountName.trim(),
  };
}

export async function resolveNigerianBankAccount(bankCode: string, accountNumber: string) {
  const secret = process.env['PAYSTACK_SECRET_KEY'];
  if (!secret) {
    return {
      configured: false as const,
      error:
        'Automatic bank name lookup is optional. Add PAYSTACK_SECRET_KEY in Settings → Secrets to enable instant verification, or enter the account name manually.',
    };
  }
  const url = `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const data = (await resp.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: { account_name?: string; account_number?: string };
  };
  if (!resp.ok || !data.status || !data.data?.account_name) {
    throw new Error(data.message || 'Could not verify that bank account. Please double-check the digits.');
  }
  return {
    configured: true as const,
    accountName: data.data.account_name,
    accountNumber: data.data.account_number || accountNumber,
  };
}

function getVtpassBaseUrl(): string {
  const raw = (process.env['VTPASS_BASE_URL'] || 'https://vtpass.com/api').replace(/\/+$/, '');
  try {
    const parsed = new URL(raw);
    const allowedHosts = new Set(['vtpass.com', 'api-service.vtpass.com', 'sandbox.vtpass.com']);
    if (parsed.protocol === 'https:' && allowedHosts.has(parsed.hostname.toLowerCase())) {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Fallback to official production endpoint
  }
  return 'https://vtpass.com/api';
}

export function buildVtpassRequestId(): string {
  const lagos = new Date(Date.now() + 60 * 60 * 1000); // WAT (UTC+1)
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${lagos.getUTCFullYear()}${pad(lagos.getUTCMonth() + 1)}${pad(lagos.getUTCDate())}${pad(lagos.getUTCHours())}${pad(lagos.getUTCMinutes())}`;
  return `${stamp}${crypto.randomBytes(4).toString('hex')}`;
}

export async function vendDataViaVtpass(input: z.infer<typeof DataOrderPurchaseSchema>) {
  const plan = DATA_PLANS.find((p) => p.id === input.planId);
  if (!plan) {
    throw new Error('Selected data plan does not exist.');
  }
  if (!isValidNigerianPhone(input.recipientPhone)) {
    throw new Error('Enter a valid 11-digit Nigerian phone number (e.g. 08031234567).');
  }
  const phone = normalizeNigerianPhone(input.recipientPhone);
  const requestId = buildVtpassRequestId();
  const refCode = `RND-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const apiKey = process.env['VTPASS_API_KEY'];
  const secretKey = process.env['VTPASS_SECRET_KEY'];
  if (!apiKey || !secretKey || !process.env['VTPASS_PUBLIC_KEY']) {
    return {
      configured: false as const,
      refCode,
      plan,
      recipientPhone: phone,
      network: (input.network || plan.network) as TelecomNetwork,
      priceNgn: plan.priceNgn,
      message:
        'Order prepared and saved! Direct auto-delivery connects once VTPASS_API_KEY, VTPASS_PUBLIC_KEY & VTPASS_SECRET_KEY are added in Settings → Secrets. You can also pay via Paystack or confirm via WhatsApp.',
    };
  }

  const baseUrl = getVtpassBaseUrl();
  const resp = await fetch(`${baseUrl}/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': apiKey,
      'secret-key': secretKey,
    },
    body: JSON.stringify({
      request_id: requestId,
      serviceID: plan.vtpassServiceId,
      billersCode: phone,
      variation_code: plan.vtpassVariationCode,
      amount: plan.priceNgn,
      phone,
    }),
  });

  const payload = (await resp.json().catch(() => ({}))) as {
    code?: string;
    response_description?: string;
    content?: { transactions?: { status?: string; transactionId?: string } };
  };

  if (!resp.ok || (payload.code && payload.code !== '000' && payload.code !== '099')) {
    throw new Error(payload.response_description || `VTpass delivery failed (HTTP ${resp.status}).`);
  }

  const providerStatus = payload.content?.transactions?.status || 'delivered';
  return {
    configured: true as const,
    refCode,
    plan,
    recipientPhone: phone,
    network: (input.network || plan.network) as TelecomNetwork,
    priceNgn: plan.priceNgn,
    providerRef: payload.content?.transactions?.transactionId || requestId,
    status: providerStatus === 'delivered' ? ('delivered' as const) : ('processing' as const),
    message: payload.response_description || 'Data bundle delivered successfully.',
  };
}
