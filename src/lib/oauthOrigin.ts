export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export function isSafeExternalUrl(raw: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}
