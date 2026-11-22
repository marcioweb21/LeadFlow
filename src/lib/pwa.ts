import { useSyncExternalStore } from "react";

/**
 * Estado do app instalável (PWA). O navegador dispara `beforeinstallprompt`
 * uma única vez e cedo, então o evento é guardado aqui, num estado global,
 * para qualquer botão "Instalar app" usar depois.
 */

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type InstallPlatform = "ios" | "android" | "desktop";

type PwaState = {
  /** O navegador oferece instalar com um toque (Chrome, Edge, Samsung). */
  canPrompt: boolean;
  /** Já está aberto como app instalado. */
  installed: boolean;
  /** Mostrar a janela com o passo a passo. */
  helpOpen: boolean;
};

let deferred: InstallPromptEvent | null = null;
let state: PwaState = { canPrompt: false, installed: false, helpOpen: false };
const listeners = new Set<() => void>();
let started = false;

function set(patch: Partial<PwaState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

const SERVER_STATE: PwaState = { canPrompt: false, installed: false, helpOpen: false };

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function installPlatform(): InstallPlatform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent;
  // iPadOS se apresenta como Mac; o toque denuncia.
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

/** Chamado uma vez na raiz do app: registra o service worker e escuta a instalação. */
export function startPwa() {
  if (started || typeof window === "undefined") return;
  started = true;
  set({ installed: isStandalone() });

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    set({ canPrompt: true });
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    set({ canPrompt: false, installed: true, helpOpen: false });
  });

  if ("serviceWorker" in navigator) {
    const register = () => void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }
}

/**
 * Instala o app: usa o aviso do próprio navegador quando ele existe e,
 * se não existir (iPhone, Firefox, aviso já recusado), abre o passo a passo.
 */
export async function installApp() {
  if (deferred) {
    const ev = deferred;
    deferred = null;
    set({ canPrompt: false });
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    if (outcome === "accepted") set({ installed: true });
    return;
  }
  set({ helpOpen: true });
}

export function setInstallHelpOpen(open: boolean) {
  set({ helpOpen: open });
}

export function usePwa() {
  return useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
}
