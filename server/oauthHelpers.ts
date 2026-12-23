import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { decryptJsonFile, encryptJsonFile } from './security.ts';

export type OAuthSocialProvider = 'youtube' | 'linkedin' | 'x' | 'meta';

export interface StoredSocialConnection {
  provider: OAuthSocialProvider;
  accessToken: string;
  refreshToken?: string;
  accountId: string;
  accountName: string;
  pageId?: string;
  pageName?: string;
  pageAccessToken?: string;
  igUserId?: string;
  connectedAt: number;
  expiresAt: number;
}

interface PendingStateEntry {
  provider: OAuthSocialProvider;
  nonceHash: string;
  codeVerifier?: string;
  expiresAt: number;
}

interface SessionBucket {
  connections: Partial<Record<OAuthSocialProvider, StoredSocialConnection>>;
  expiresAt: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

const OAUTH_STORE_PATH = path.resolve(os.tmpdir(), 'ruffneck-os-state', 'oauth-sessions.enc.json');

const globalStore = globalThis as typeof globalThis & {
  __cadenceOAuthPendingStates?: Map<string, PendingStateEntry>;
  __cadenceOAuthSessions?: Map<string, SessionBucket>;
};

const pendingStates = (globalStore.__cadenceOAuthPendingStates ??= new Map());
const sessions = (globalStore.__cadenceOAuthSessions ??= (() => {
  const saved = decryptJsonFile<Array<[string, SessionBucket]>>(OAUTH_STORE_PATH);
  const map = new Map<string, SessionBucket>();
  if (Array.isArray(saved)) {
    const now = Date.now();
    for (const [k, v] of saved) {
      if (typeof k === 'string' && v && typeof v.expiresAt === 'number' && v.expiresAt > now) {
        map.set(k, v);
      }
    }
  }
  return map;
})());

function persistSessions(): void {
  try {
    encryptJsonFile(OAUTH_STORE_PATH, Array.from(sessions.entries()));
  } catch (err) {
    console.warn('OAuth session persistence warning:', err instanceof Error ? err.message : err);
  }
}

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(
  originHeader: string | undefined,
  forwardedHost?: string | string[] | undefined,
): boolean {
  if (!originHeader) return false;
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    return false;
  }
  try {
    if (originHeader === getExpectedOrigin()) return true;
  } catch {
    // Fallback to request host check below
  }
  const rawHost = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost;
  if (rawHost) {
    const cleanHost = rawHost.split(',')[0].trim().toLowerCase();
    if (cleanHost && parsedOrigin.host.toLowerCase() === cleanHost) {
      return parsedOrigin.protocol === 'https:' || cleanHost.startsWith('localhost');
    }
  }
  return false;
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createPkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier, 'ascii')
    .digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function createOAuthState(
  provider: OAuthSocialProvider,
  codeVerifier?: string,
): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    provider,
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): { provider: OAuthSocialProvider; codeVerifier?: string } | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return null;
  }
  return { provider: entry.provider, codeVerifier: entry.codeVerifier };
}

export function saveSocialConnection(
  sessionId: string,
  conn: StoredSocialConnection,
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  const existing = sessions.get(sessionId);
  const connections = existing ? { ...existing.connections } : {};
  connections[conn.provider] = conn;
  sessions.set(sessionId, {
    connections,
    expiresAt: now + SESSION_TTL_MS,
  });
  persistSessions();
}

export function getSocialConnections(
  sessionId: string | undefined,
): Partial<Record<OAuthSocialProvider, StoredSocialConnection>> {
  if (!sessionId) return {};
  const entry = sessions.get(sessionId);
  if (!entry) return {};
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return {};
  }
  return entry.connections;
}

export function removeSocialConnection(
  sessionId: string | undefined,
  provider?: OAuthSocialProvider,
): void {
  if (!sessionId) return;
  if (!provider) {
    sessions.delete(sessionId);
    persistSessions();
    return;
  }
  const entry = sessions.get(sessionId);
  if (!entry) return;
  delete entry.connections[provider];
  persistSessions();
}

export function renderOAuthCallbackHtml(
  success: boolean,
  provider?: OAuthSocialProvider,
  errorMessage?: string,
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider: provider || '' }
    : {
        type: 'OAUTH_AUTH_ERROR',
        provider: provider || '',
        error: errorMessage || 'Authentication failed',
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Social account connected. This window will close automatically.'
    : 'Connection could not be completed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Social Connection</title></head>
  <body style="font-family:system-ui,sans-serif;padding:32px;color:#111827;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}


export function isProviderConfigured(provider: OAuthSocialProvider): boolean {
  if (provider === 'youtube') {
    return Boolean(process.env['YOUTUBE_CLIENT_ID'] && process.env['YOUTUBE_CLIENT_SECRET']);
  }
  if (provider === 'linkedin') {
    return Boolean(process.env['LINKEDIN_CLIENT_ID'] && process.env['LINKEDIN_CLIENT_SECRET']);
  }
  if (provider === 'x') {
    return Boolean(process.env['X_CLIENT_ID'] && process.env['X_CLIENT_SECRET']);
  }
  return Boolean(process.env['META_APP_ID'] && process.env['META_APP_SECRET']);
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}
