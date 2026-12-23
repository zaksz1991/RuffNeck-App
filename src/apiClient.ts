import { auth } from './firebase';

/**
 * Authenticated fetch wrapper for RuffNeck Entertainment App backend routes.
 * Automatically attaches the signed-in user's Firebase ID token so server-side
 * authentication and per-user rate limiting work seamlessly.
 */
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    } catch {
      // Proceed without token; protected endpoints will return 401 cleanly
    }
  }
  return fetch(input, {
    ...init,
    headers,
    credentials: init.credentials ?? 'same-origin',
  });
}
