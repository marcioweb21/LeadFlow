/**
 * Meta Pixel / Conversions API — fonte única de configuração:
 * Integrações → Meta (tabela `integrations`, provider = "meta").
 * O Pixel ID é público (usado no navegador); o access token nunca sai do servidor.
 */

const GRAPH_VERSION = "v21.0";

type MetaConfig = { pixelId: string | null; accessToken: string | null; testEventCode: string | null };

export async function getMetaConfig(orgId: string): Promise<MetaConfig> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("integrations")
    .select("config, is_active")
    .eq("organization_id", orgId)
    .eq("provider", "meta")
    .maybeSingle();
  if (!data?.is_active) return { pixelId: null, accessToken: null, testEventCode: null };
  const config = (data.config ?? {}) as Record<string, string>;
  const pixelId = (config["pixel_id"] ?? "").trim() || null;
  return {
    pixelId,
    accessToken: (config["access_token"] ?? "").trim() || null,
    testEventCode: (config["test_event_code"] ?? "").trim() || null,
  };
}

/** Pixel ID público para uso no frontend (nunca retorna o token). */
export async function getPublicPixelId(orgId: string): Promise<string | null> {
  return (await getMetaConfig(orgId)).pixelId;
}

/**
 * Resolve o Pixel de uma página pública seguindo a prioridade:
 * 1) Pixel específico do funil  2) Pixel Global  3) nenhum.
 * Nunca retorna dois pixels — a página carrega um único fbq('init').
 */
export async function resolvePixelId(
  orgId: string,
  funnel?: { pixel_mode?: string | null; pixel_id?: string | null } | null,
): Promise<string | null> {
  const own = (funnel?.pixel_id ?? "").trim();
  if (funnel?.pixel_mode === "custom" && own) return own;
  return getPublicPixelId(orgId);
}


async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Envia um evento server-side para a Conversions API usando o MESMO event_id do Pixel,
 * garantindo deduplicação (o Meta descarta o duplicado automaticamente).
 */
export async function sendMetaCapiEvent(params: {
  orgId: string;
  eventName: "Lead" | "Contact" | "Schedule" | "ViewContent" | "PageView" | "Purchase";
  eventId: string;
  /** Pixel específico do funil; se ausente, usa o Pixel Global. */
  pixelId?: string | null;
  eventSourceUrl?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
  actionSource?: "website" | "system_generated";
  /** Valor monetário real da conversão (nunca inventar valor). */
  value?: number | null;
  currency?: string | null;
  user?: { email?: string | null; phone?: string | null; name?: string | null; fbp?: string | null; fbc?: string | null };
  custom?: Record<string, unknown>;
}): Promise<{ sent: boolean; error?: string }> {
  const { pixelId: globalPixel, accessToken, testEventCode } = await getMetaConfig(params.orgId);
  const pixelId = (params.pixelId ?? "").trim() || globalPixel;
  if (!pixelId || !accessToken) return { sent: false, error: "meta_not_configured" };

  const user_data: Record<string, unknown> = {};
  if (params.user?.email) user_data["em"] = [await sha256(params.user.email)];
  if (params.user?.phone) user_data["ph"] = [await sha256(params.user.phone.replace(/\D/g, ""))];
  if (params.user?.name) user_data["fn"] = [await sha256(params.user.name.split(" ")[0] ?? params.user.name)];
  if (params.user?.fbp) user_data["fbp"] = params.user.fbp;
  if (params.user?.fbc) user_data["fbc"] = params.user.fbc;
  if (params.clientIp) user_data["client_ip_address"] = params.clientIp;
  if (params.userAgent) user_data["client_user_agent"] = params.userAgent;

  const custom_data: Record<string, unknown> = { ...(params.custom ?? {}) };
  if (typeof params.value === "number" && Number.isFinite(params.value) && params.value > 0) {
    custom_data["value"] = params.value;
    custom_data["currency"] = params.currency ?? "BRL";
  }

  const body: Record<string, unknown> = {
    data: [
      {
        event_name: params.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: params.eventId,
        action_source: params.actionSource ?? "website",
        event_source_url: params.eventSourceUrl ?? undefined,
        user_data,
        custom_data,
      },
    ],
  };
  if (testEventCode) body["test_event_code"] = testEventCode;


  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(accessToken)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { sent: false, error: `capi_${res.status}` };
    return { sent: true };
  } catch (e) {
    return { sent: false, error: (e as Error).message };
  }
}
