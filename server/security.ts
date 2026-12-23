import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

export interface AuthenticatedUser {
  uid: string;
  email?: string;
  emailVerified?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

// Read public projectId from firebase-applet-config.json (never a secret)
function loadFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return parsed.projectId;
      }
    }
  } catch {
    // Fallback below
  }
  return process.env['FIREBASE_PROJECT_ID'] || '';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CachedCerts {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CachedCerts | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }
  const resp = await fetch(CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Unable to fetch Firebase public keys (HTTP ${resp.status}).`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/i);
  const ttlSec = match ? Math.min(Number(match[1]) || 3600, 6 * 3600) : 3600;
  certCache = { certs, expiresAt: now + ttlSec * 1000 };
  return certs;
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

export async function verifyFirebaseIdToken(token: string): Promise<AuthenticatedUser> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase projectId is not configured on the server.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm.');
  }

  const certs = await getGooglePublicCerts();
  let certPem = certs[header.kid];
  if (!certPem) {
    // Key rotation: refresh cache once
    certCache = null;
    const fresh = await getGooglePublicCerts();
    certPem = fresh[header.kid];
    if (!certPem) {
      throw new Error('Signing key not found.');
    }
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = base64UrlDecode(sigB64);
  const valid = verifier.verify(certPem, signature);
  if (!valid) {
    throw new Error('Invalid token signature.');
  }

  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload.iss !== expectedIssuer) {
    throw new Error('Invalid token issuer.');
  }
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Invalid token audience.');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Invalid token subject.');
  }
  if (!payload.exp || payload.exp <= nowSec - 30) {
    throw new Error('Token expired.');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Token issued-at timestamp invalid.');
  }

  return {
    uid: payload.sub,
    email: payload.email,
    emailVerified: Boolean(payload.email_verified),
  };
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }
  try {
    req.authUser = await verifyFirebaseIdToken(token);
    next();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid session token.';
    res.status(401).json({ error: `Session verification failed: ${msg}` });
  }
}

interface RateBucket {
  timestamps: number[];
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  bucketName: string;
}) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.authUser?.uid || req.ip || 'anon';
    const now = Date.now();
    const cutoff = now - options.windowMs;

    // Periodic pruning to avoid unbounded memory growth
    if (buckets.size > 5000) {
      for (const [k, v] of buckets.entries()) {
        const kept = v.timestamps.filter((t) => t > cutoff);
        if (kept.length === 0) buckets.delete(k);
        else buckets.set(k, { timestamps: kept });
      }
    }

    const entry = buckets.get(key) || { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

    res.setHeader('X-RateLimit-Limit', String(options.max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.max - entry.timestamps.length)));

    if (entry.timestamps.length >= options.max) {
      const oldest = entry.timestamps[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Rate limit reached for ${options.bucketName}. Please retry in ${retryAfterSec}s.`,
      });
      return;
    }

    entry.timestamps.push(now);
    buckets.set(key, entry);
    next();
  };
}

// --- AES-256-GCM Encryption for persistent server-side state ---
const ephemeralKey = crypto.randomBytes(32);

function getEncryptionKey(): Buffer {
  const configured = process.env['OAUTH_ENCRYPTION_KEY'];
  if (configured && configured.trim().length >= 16) {
    return crypto.createHash('sha256').update(configured.trim(), 'utf8').digest();
  }
  return ephemeralKey;
}

export function isPersistentKeyConfigured(): boolean {
  const configured = process.env['OAUTH_ENCRYPTION_KEY'];
  return Boolean(configured && configured.trim().length >= 16);
}

export function encryptJsonFile(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload = JSON.stringify({
    v: 1,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, payload, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

export function decryptJsonFile<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
      v?: number;
      iv?: string;
      tag?: string;
      data?: string;
    };
    if (raw.v !== 1 || !raw.iv || !raw.tag || !raw.data) return null;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(raw.iv, 'base64'),
    );
    decipher.setAuthTag(Buffer.from(raw.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(raw.data, 'base64')),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString('utf8')) as T;
  } catch {
    return null;
  }
}
