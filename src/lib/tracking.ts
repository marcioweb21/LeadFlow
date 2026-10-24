/**
 * Camada única de rastreamento (Meta Pixel do navegador).
 * O pixel é sempre o configurado em Integrações → Meta; nunca há configuração paralela.
 * Todos os disparos são deduplicados por event_id + chave de sessão.
 */

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & { queue?: unknown[]; callMethod?: (...a: unknown[]) => void; loaded?: boolean; version?: string; push?: unknown };
    _fbq?: unknown;
  }
}

const TRACK_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "ttclid"] as const;
const STORE_KEY = "lf_tracking";

export type TrackingData = Record<string, string>;

/** Lê UTMs/click ids da URL, persistindo na sessão (primeiro toque vence). */
export function collectTracking(): TrackingData {
  if (typeof window === "undefined") return {};
  let stored: TrackingData = {};
  try {
    stored = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "{}");
  } catch {
    stored = {};
  }
  const params = new URLSearchParams(window.location.search);
  for (const key of TRACK_KEYS) {
    const value = params.get(key);
    if (value && !stored[key]) stored[key] = value.slice(0, 500);
  }
  if (!stored["referrer"] && document.referrer) stored["referrer"] = document.referrer.slice(0, 500);
  stored["landing_page"] = window.location.href.slice(0, 500);
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(stored));
  } catch {
    /* sessão indisponível */
  }
  return stored;
}

export function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]!) : undefined;
}

/** Identificadores do navegador usados pela Conversions API para deduplicar/atribuir. */
export function browserIds() {
  return { fbp: readCookie("_fbp"), fbc: readCookie("_fbc") };
}

export function newEventId(prefix: string) {
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${rnd}`;
}

let initialized: string | null = null;

const FB_SCRIPT_SRC = "https://connect.facebook.net/en_US/fbevents.js";

/**
 * Injeta o script oficial do Meta somente depois que a página terminou de carregar
 * (e o navegador ficou ocioso). O script tem ~100 KB e, em 4G, disputava banda com o
 * JavaScript do formulário, atrasando o momento em que o visitante consegue responder.
 * Nenhum evento é perdido: até o script chegar, a fila padrão do `fbq` guarda
 * init/PageView/ViewContent/Lead com os mesmos parâmetros e event_id.
 */
function loadPixelScriptDeferred() {
  if (document.querySelector(`script[src="${FB_SCRIPT_SRC}"]`)) return;
  const inject = () => {
    if (document.querySelector(`script[src="${FB_SCRIPT_SRC}"]`)) return;
    const script = document.createElement("script");
    script.async = true;
    script.src = FB_SCRIPT_SRC;
    document.head.appendChild(script);
  };
  const whenIdle = () => {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    // Teto de 1,5 s: navegadores internos do Facebook/Instagram às vezes nunca ficam "ociosos".
    if (ric) ric(inject, { timeout: 1500 });
    else window.setTimeout(inject, 200);
  };
  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
}

/** Carrega o pixel uma única vez por página. Não dispara PageView automaticamente. */
export function initPixel(pixelId?: string | null) {
  if (typeof window === "undefined" || !pixelId) return false;
  if (initialized === pixelId) return true;
  if (!window.fbq) {
    const n: any = (window.fbq = function (...args: unknown[]) {
      n.callMethod ? n.callMethod.apply(n, args) : n.queue!.push(args);
    });
    if (!window._fbq) window._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = "2.0";
    n.queue = [];
    loadPixelScriptDeferred();
  }
  window.fbq!("init", pixelId);
  initialized = pixelId;
  return true;
}

function onceKey(key: string) {
  if (typeof window === "undefined") return false;
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
    return true;
  } catch {
    return true;
  }
}

/**
 * Dispara um evento padrão do Meta Pixel.
 * `dedupeKey` garante um único disparo por sessão (PageView/ViewContent/Lead).
 */
export function trackPixel(
  event: "PageView" | "ViewContent" | "Lead" | "Contact" | "Schedule",
  params: Record<string, unknown> = {},
  options: { eventId?: string; dedupeKey?: string } = {},
) {
  if (typeof window === "undefined") return false;
  if (options.dedupeKey && !onceKey(options.dedupeKey)) return false;
  if (!window.fbq) return false;
  window.fbq("track", event, params, options.eventId ? { eventID: options.eventId } : undefined);
  return true;
}
