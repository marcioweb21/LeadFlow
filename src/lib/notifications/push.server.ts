/**
 * Envio de Web Push (RFC 8291) usando WebCrypto — compatível com o runtime de
 * borda do projeto. As chaves VAPID ficam apenas no servidor (Secrets).
 */
import { buildPushPayload, type PushSubscription } from "@block65/webcrypto-web-push";

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag?: string;
  priority?: "low" | "normal" | "high" | "urgent";
  notificationId?: string;
};

export function vapidPublicKey(): string | null {
  return process.env["VAPID_PUBLIC_KEY"] ?? null;
}

function vapidKeys() {
  const publicKey = process.env["VAPID_PUBLIC_KEY"];
  const privateKey = process.env["VAPID_PRIVATE_KEY"];
  const subject = process.env["VAPID_SUBJECT"] ?? "mailto:suporte@leadflow.app";
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

export type StoredSubscription = { id: string; endpoint: string; p256dh: string; auth: string };

export type PushResult = { ok: boolean; gone: boolean; status?: number; error?: string };

/** Envia uma notificação para um dispositivo. `gone: true` indica subscription inválida. */
export async function sendPush(sub: StoredSubscription, payload: PushPayload): Promise<PushResult> {
  const vapid = vapidKeys();
  if (!vapid) return { ok: false, gone: false, error: "VAPID não configurado" };

  const subscription: PushSubscription = {
    endpoint: sub.endpoint,
    expirationTime: null,
    keys: { auth: sub.auth, p256dh: sub.p256dh },
  };

  try {
    const urgency = payload.priority === "urgent" || payload.priority === "high" ? "high" : "normal";
    const request = await buildPushPayload(
      { data: payload, options: { ttl: 60 * 60 * 12, urgency } },
      subscription,
      vapid,
    );
    const response = await fetch(sub.endpoint, {
      method: request.method,
      headers: request.headers,
      body: request.body as unknown as BodyInit,
    });
    if (response.ok) return { ok: true, gone: false, status: response.status };
    return {
      ok: false,
      gone: response.status === 404 || response.status === 410,
      status: response.status,
      error: await response.text().catch(() => ""),
    };
  } catch (error) {
    return { ok: false, gone: false, error: error instanceof Error ? error.message : "Falha ao enviar push" };
  }
}
