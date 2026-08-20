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