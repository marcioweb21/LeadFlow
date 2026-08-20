import { buildPushPayload } from "@block65/webcrypto-web-push";

export type PushPayload = {
  id?: string;
  title: string;
  body?: string | null;
  url?: string | null;
  actionLabel?: string | null;
  priority?: string | null;
  tag?: string | null;
};

function vapid() {
  const publicKey = process.env["VAPID_PUBLIC_KEY"];
  const privateKey = process.env["VAPID_PRIVATE_KEY"];
  const subject = process.env["VAPID_SUBJECT"] ?? "mailto:no-reply@leadflow.app";
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

export function getVapidPublicKey() {
  return process.env["VAPID_PUBLIC_KEY"] ?? null;
}

/**
 * Envia a notificação para todos os dispositivos inscritos do usuário.
 * Inscrições expiradas (404/410) são removidas automaticamente.
 */
export async function sendWebPushToUser(userId: string, payload: PushPayload) {
  const keys = vapid();
  if (!keys) return { sent: 0, removed: 0 };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: devices } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);

  if (!devices?.length) return { sent: 0, removed: 0 };

  const message = {
    data: {
      id: payload.id ?? null,
      title: payload.title,
      body: payload.body ?? "",
      url: payload.url ?? "/dashboard",
      actionLabel: payload.actionLabel ?? null,
      priority: payload.priority ?? "medium",
      tag: payload.tag ?? payload.id ?? null,
    },
    options: {
      ttl: 60 * 60 * 6,
      urgency: (payload.priority === "critical" ? "high" : "normal") as "high" | "normal",
    },
  };

  let sent = 0;
  const expired: string[] = [];

  await Promise.all(
    devices.map(async (device) => {
      const subscription = {
        endpoint: device.endpoint,
        expirationTime: null,
        keys: { p256dh: device.p256dh, auth: device.auth },
      };
      try {
        const request = await buildPushPayload(message, subscription, keys);
        const response = await fetch(device.endpoint, {
          method: request.method,
          headers: request.headers,
          body: request.body as unknown as BodyInit,
        });
        if (response.status === 404 || response.status === 410) {
          expired.push(device.id);
          return;
        }
        if (response.ok) {
          sent += 1;
          await supabaseAdmin
            .from("push_subscriptions")
            .update({ last_sent_at: new Date().toISOString(), failure_count: 0 })
            .eq("id", device.id);
        } else {
          await supabaseAdmin.rpc("noop" as never).catch?.(() => null);
        }
      } catch {
        /* falha de rede isolada não interrompe os demais aparelhos */
      }
    }),
  );

  if (expired.length) {
    await supabaseAdmin.from("push_subscriptions").delete().in("id", expired);
  }

  return { sent, removed: expired.length };
}
