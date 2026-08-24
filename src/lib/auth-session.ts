export type StoredAuthSession = {
  access_token: string;
  refresh_token: string;
  expires_at: number | undefined;
  expires_in: number;
  token_type: string;
  user: {
    id: string;
    email: string | undefined;
  };
};

let refreshPromise: Promise<string | null> | null = null;

function getStorageKey(): string {
  const projectId = import.meta.env["VITE_SUPABASE_PROJECT_ID"];
  return `sb-${projectId}-auth-token`;
}

export function readStoredSession(): StoredAuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getStorageKey());
    if (!raw) return null;
    const session = JSON.parse(raw) as StoredAuthSession;
    if (!session.access_token || !session.refresh_token || !session.user?.id) return null;
    return session;
  } catch {
    return null;
  }
}

export function readValidAccessToken(): string | null {
  const session = readStoredSession();
  if (!session) return null;
  if (session.expires_at && session.expires_at <= Math.floor(Date.now() / 1000)) return null;
  return session.access_token;
}

/**
 * Returns a usable access token, renewing the session when it is expired or
 * close to expiring. Navigation guards and server-function middleware share
 * this path so a normal route change never turns token expiry into a logout.
 */
export async function ensureValidAccessToken(): Promise<string | null> {
  const session = readStoredSession();
  if (!session) return null;

  const now = Math.floor(Date.now() / 1000);
  const hasSafeLifetime = !session.expires_at || session.expires_at > now + 60;
  if (hasSafeLifetime) return session.access_token;

  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data, error } = await supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });

      if (error || !data.session || !data.user) {
        clearStoredSession();
        return null;
      }

      const renewed: StoredAuthSession = {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        expires_in: data.session.expires_in,
        token_type: data.session.token_type,
        user: {
          id: data.user.id,
          email: data.user.email,
        },
      };
      storeSession(renewed);
      return renewed.access_token;
    } catch {
      // A transient network failure must not destroy a refreshable session.
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export function storeSession(session: StoredAuthSession): void {
  window.localStorage.setItem(getStorageKey(), JSON.stringify(session));
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("sb-") && key.endsWith("-auth-token")) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Storage may be unavailable in privacy-restricted browser contexts.
  }
}