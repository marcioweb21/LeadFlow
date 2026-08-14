/**
 * Sessão do visitante e origem de primeiro toque.
 * A sessão sobrevive à navegação entre páginas; o primeiro toque nunca é sobrescrito.
 */

const SESSION_KEY = "lf_session_id";
const FIRST_TOUCH_KEY = "lf_first_touch";

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

export function getSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return `s-${Date.now()}`;
  }
}

/** Guarda (uma única vez) a primeira origem conhecida do visitante. */
export function firstTouch(tracking: Record<string, string>): Record<string, string> {
  if (typeof window === "undefined") return {};
  let stored: Record<string, string> = {};
  try {
    stored = JSON.parse(localStorage.getItem(FIRST_TOUCH_KEY) ?? "{}");
  } catch {
    stored = {};
  }
  if (!Object.keys(stored).length) {
    for (const key of UTM_KEYS) if (tracking[key]) stored[key] = tracking[key]!;
    if (Object.keys(stored).length) {
      try {
        localStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify(stored));
      } catch {
        /* storage indisponível */
      }
    }
  }
  const out: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const value = stored[key] ?? tracking[key];
    if (value) out[`first_touch_${key}`] = value;
  }
  return out;
}
