import { z } from 'zod';
import { isPersistentKeyConfigured } from './security.ts';

export const SendEmailSchema = z.object({
  to: z.string().email().max(200),
  subject: z.string().min(1).max(240),
  body: z.string().min(1).max(10000),
  replyTo: z.string().email().optional(),
});

export const SendWhatsAppSchema = z.object({
  toPhone: z
    .string()
    .min(8)
    .max(20)
    .regex(/^\+?[0-9\s\-()]+$/),
  message: z.string().min(1).max(4000),
});

export const InitializePaymentSchema = z.object({
  email: z.string().email().max(200),
  amountNgn: z.number().min(100).max(50_000_000),
  referenceLabel: z.string().min(2).max(120),
  callbackUrl: z.string().url().optional(),
});

export function getIntegrationsStatus() {
  return {
    gemini: Boolean(process.env['GEMINI_API_KEY']),
    resendEmail: Boolean(process.env['RESEND_API_KEY'] && process.env['RESEND_FROM_EMAIL']),
    whatsappCloud: Boolean(
      process.env['WHATSAPP_ACCESS_TOKEN'] && process.env['WHATSAPP_PHONE_NUMBER_ID'],
    ),
    paystack: Boolean(process.env['PAYSTACK_SECRET_KEY']),
    vtpass: Boolean(
      process.env['VTPASS_API_KEY'] &&
        process.env['VTPASS_PUBLIC_KEY'] &&
        process.env['VTPASS_SECRET_KEY'],
    ),
    ga4: Boolean(process.env['GA4_MEASUREMENT_ID']),
    persistentEncryption: isPersistentKeyConfigured(),
    oauth: {
      youtube: Boolean(process.env['YOUTUBE_CLIENT_ID'] && process.env['YOUTUBE_CLIENT_SECRET']),
      linkedin: Boolean(process.env['LINKEDIN_CLIENT_ID'] && process.env['LINKEDIN_CLIENT_SECRET']),
      x: Boolean(process.env['X_CLIENT_ID'] && process.env['X_CLIENT_SECRET']),
      meta: Boolean(process.env['META_APP_ID'] && process.env['META_APP_SECRET']),
    },
  };
}

export async function sendEmailViaResend(params: z.infer<typeof SendEmailSchema>) {
  const apiKey = process.env['RESEND_API_KEY'];
  const from = process.env['RESEND_FROM_EMAIL'];
  if (!apiKey || !from) {
    return {
      configured: false as const,
      error:
        'Resend email is not configured yet. Add RESEND_API_KEY and RESEND_FROM_EMAIL in Settings → Secrets.',
    };
  }
  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      text: params.body,
      ...(params.replyTo ? { reply_to: params.replyTo } : {}),
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!resp.ok) {
    throw new Error(data.message || `Resend failed with HTTP ${resp.status}.`);
  }
  return { configured: true as const, id: data.id || '' };
}

export async function sendWhatsAppCloudMessage(params: z.infer<typeof SendWhatsAppSchema>) {
  const token = process.env['WHATSAPP_ACCESS_TOKEN'];
  const phoneId = process.env['WHATSAPP_PHONE_NUMBER_ID'];
  if (!token || !phoneId) {
    return {
      configured: false as const,
      error:
        'WhatsApp Cloud API is not configured yet. Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in Settings → Secrets.',
    };
  }
  const normalizedPhone = params.toPhone.replace(/\D/g, '');
  const resp = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: normalizedPhone,
      type: 'text',
      text: { body: params.message },
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    messages?: Array<{ id?: string }>;
    error?: { message?: string };
  };
  if (!resp.ok) {
    throw new Error(data.error?.message || `WhatsApp API failed with HTTP ${resp.status}.`);
  }
  return { configured: true as const, id: data.messages?.[0]?.id || '' };
}

export async function initializePaystackCheckout(params: z.infer<typeof InitializePaymentSchema>) {
  const secret = process.env['PAYSTACK_SECRET_KEY'];
  if (!secret) {
    return {
      configured: false as const,
      error: 'Paystack is not configured yet. Add PAYSTACK_SECRET_KEY in Settings → Secrets.',
    };
  }
  let safeCallback: string | undefined;
  if (params.callbackUrl) {
    try {
      const u = new URL(params.callbackUrl);
      if (u.protocol === 'https:') safeCallback = u.toString();
    } catch {
      safeCallback = undefined;
    }
  }
  const resp = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: params.email,
      amount: Math.round(params.amountNgn * 100), // Paystack expects kobo
      currency: 'NGN',
      metadata: { label: params.referenceLabel },
      ...(safeCallback ? { callback_url: safeCallback } : {}),
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };
  if (!resp.ok || !data.status || !data.data?.authorization_url) {
    throw new Error(data.message || `Paystack initialize failed (HTTP ${resp.status}).`);
  }
  return {
    configured: true as const,
    authorizationUrl: data.data.authorization_url,
    reference: data.data.reference || '',
  };
}
