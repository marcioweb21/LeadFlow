/**
 * Hook de push no navegador: permissão, service worker e subscription.
 * Nenhuma chave privada trafega aqui — apenas a chave pública VAPID.
 */
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getPushPublicKey, savePushSubscription } from "@/lib/notifications.functions";

export type PushPermission = "unsupported" | "default" | "granted" | "denied";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function bufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function deviceLabel(): string {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : /Firefox\//.test(ua)
            ? "Firefox"
            : "Navegador";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/.test(ua)
      ? "iOS"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "Dispositivo";
  return `${browser} — ${os}`;
}

/** iOS só entrega Web Push quando o site está instalado na tela de início. */
function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/.test(navigator.userAgent);
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

type SaveInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceLabel?: string;
  userAgent?: string;
};

/** `saveSubscription`: outro destino para guardar o aparelho (ex.: FlowClean, fora do CRM). */
export function usePushNotifications(options?: {
  saveSubscription?: (data: SaveInput) => Promise<unknown>;
}) {
  const [permission, setPermission] = useState<PushPermission>("unsupported");
  const [subscribed, setSubscribed] = useState(false);
  const [swReady, setSwReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const publicKeyFn = useServerFn(getPushPublicKey);
  const defaultSaveFn = useServerFn(savePushSubscription);
  const customSave = options?.saveSubscription;
  const saveFn = useCallback(
    (args: { data: SaveInput }) => (customSave ? customSave(args.data) : defaultSaveFn(args)),
    [customSave, defaultSaveFn],
  );

  const supported =
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;

  const needsInstall = isIosSafari() && !isStandalone();

  useEffect(() => {
    if (!supported) return;
    setPermission(Notification.permission as PushPermission);
    // Registra o service worker já na abertura: sem ele o dispositivo não
    // recebe push com o navegador fechado.
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then(async (reg) => {
        setSwReady(true);
        const sub = await reg.pushManager.getSubscription();
        setSubscribed(Boolean(sub));
      })
      .catch(() => setSwReady(false));
  }, [supported]);

  const enable = useCallback(async (): Promise<{ ok: boolean; reason?: string }> => {
    if (!supported) return { ok: false, reason: "Este navegador não suporta notificações push." };
    setBusy(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result as PushPermission);
      if (result !== "granted") return { ok: false, reason: "Permissão negada pelo navegador." };

      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      const { publicKey } = await publicKeyFn();
      if (!publicKey) return { ok: false, reason: "Servidor de push não configurado." };

      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource,
        }));

      await saveFn({
        data: {
          endpoint: subscription.endpoint,
          p256dh: bufferToBase64Url(subscription.getKey("p256dh")),
          auth: bufferToBase64Url(subscription.getKey("auth")),
          deviceLabel: deviceLabel(),
          userAgent: navigator.userAgent.slice(0, 400),
        },
      });
      setSubscribed(true);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        reason: error instanceof Error ? error.message : "Falha ao ativar notificações.",
      };
    } finally {
      setBusy(false);
    }
  }, [supported, publicKeyFn, saveFn]);

  const disable = useCallback(async () => {
    if (!supported) return;
    const registration = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await registration?.pushManager.getSubscription();
    await sub?.unsubscribe();
    setSubscribed(false);
  }, [supported]);

  return { supported, permission, subscribed, busy, swReady, needsInstall, enable, disable };
}
