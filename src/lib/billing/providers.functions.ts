import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform-admin";

/**
 * Administração dos provedores de pagamento.
 *
 * Todas as funções exigem administrador da plataforma (verificação no servidor,
 * reforçada por RLS). O frontend recebe somente estado — `configured`,
 * `connected`, `last_test`, `masked_identifier`. Nenhuma credencial sai daqui.
 */

type Supa = { from: (table: string) => any };
type Ctx = { supabase: Supa; userId: string };

export const PROVIDER_ENVIRONMENTS = ["sandbox", "production"] as const;

async function audit(
  supabase: Supa,
  userId: string,
  action: string,
  resourceId: string | null,
  before: unknown,
  after: unknown,
) {
  await supabase.from("billing_audit_log").insert({
    admin_user_id: userId,
    action,
    resource: "payment_provider",
    resource_id: resourceId,
    data_before: before ?? null,
    data_after: after ?? null,
  });
}

/* ------------------------------- Listagem --------------------------------- */

export const listPaymentProviders = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { getPaymentAdapter, hasAdapter } = await import("@/lib/billing/provider");

    const [{ data: providers, error }, { data: history }] = await Promise.all([
      supabase.from("payment_providers").select("*").order("display_order", { ascending: true }),
      supabase
        .from("payment_provider_history")
        .select("id, old_provider, new_provider, reason, created_at")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    if (error) throw new Error(error.message);

    const baseUrl = process.env["PUBLIC_SITE_URL"] ?? "https://agency-ops-os.lovable.app";

    const rows = ((providers ?? []) as any[]).map((p) => {
      const adapter = hasAdapter(p.slug) ? getPaymentAdapter(p.slug) : null;
      return {
        id: p.id as string,
        name: p.name as string,
        slug: p.slug as string,
        type: p.type as string,
        active: Boolean(p.active),
        isDefault: Boolean(p.is_default),
        environment: p.environment as string,
        configured: Boolean(p.configured),
        connected: Boolean(p.connected),
        maskedIdentifier: (p.masked_identifier ?? null) as string | null,
        lastTestAt: (p.last_test_at ?? null) as string | null,
        lastTestOk: (p.last_test_ok ?? null) as boolean | null,
        lastTestMessage: (p.last_test_message ?? null) as string | null,
        lastEventAt: (p.last_event_at ?? null) as string | null,
        lastEventType: (p.last_event_type ?? null) as string | null,
        webhookUrl: `${baseUrl}/api/public/billing/webhooks/${p.slug}`,
        credentialLabels: adapter?.credentialLabels ?? { apiKey: "API Key", webhookToken: "Webhook Token" },
        implemented: Boolean(adapter && adapter.slug !== "stripe" && adapter.slug !== "pagarme" && adapter.slug !== "mercadopago"),
      };
    });

    return { rows, history: (history ?? []) as any[] };
  });

/* --------------------------- Salvar credenciais --------------------------- */

const credentialsInput = z.object({
  providerId: z.string().uuid(),
  environment: z.enum(PROVIDER_ENVIRONMENTS),
  apiKey: z.string().max(4000).optional(),
  webhookToken: z.string().max(4000).optional(),
});

export const savePaymentProviderCredentials = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => credentialsInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { writeCredentials, maskSecret } = await import("@/lib/billing/credentials.server");

    const { data: provider } = await supabase
      .from("payment_providers")
      .select("id, slug, environment, configured")
      .eq("id", data.providerId)
      .maybeSingle();
    if (!provider) throw new Error("Provedor não encontrado.");

    const saved = await writeCredentials({
      providerId: data.providerId,
      environment: data.environment,
      apiKey: data.apiKey ?? null,
      webhookToken: data.webhookToken ?? null,
    });

    const { error } = await supabase
      .from("payment_providers")
      .update({
        environment: data.environment,
        configured: Boolean(saved.apiKey),
        // Trocar credencial invalida a validação anterior.
        connected: false,
        masked_identifier: maskSecret(saved.apiKey),
        last_test_ok: null,
        last_test_message: null,
      })
      .eq("id", data.providerId);
    if (error) throw new Error(error.message);

    await audit(supabase, userId, "provider.credentials", data.providerId, null, {
      slug: provider.slug,
      environment: data.environment,
    });
    return { ok: true };
  });

/* --------------------------- Teste de conexão ----------------------------- */

export const testPaymentProviderConnection = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ providerId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { readCredentials } = await import("@/lib/billing/credentials.server");
    const { getPaymentAdapter, hasAdapter } = await import("@/lib/billing/provider");

    const { data: provider } = await supabase
      .from("payment_providers")
      .select("id, slug, environment")
      .eq("id", data.providerId)
      .maybeSingle();
    if (!provider) throw new Error("Provedor não encontrado.");
    if (!hasAdapter(provider.slug)) throw new Error("Este provedor ainda não possui integração disponível.");

    const credentials = await readCredentials(provider.id, provider.environment);
    let result = { ok: false, message: "Configure as credenciais antes de testar." };
    if (credentials?.apiKey) {
      result = await getPaymentAdapter(provider.slug).testConnection(credentials);
    }

    await supabase
      .from("payment_providers")
      .update({
        connected: result.ok,
        last_test_at: new Date().toISOString(),
        last_test_ok: result.ok,
        last_test_message: result.message.slice(0, 300),
      })
      .eq("id", provider.id);

    await audit(supabase, userId, "provider.test", provider.id, null, { ok: result.ok });
    return result;
  });

/* -------------------------- Ambiente do provedor -------------------------- */

export const setPaymentProviderEnvironment = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) =>
    z.object({ providerId: z.string().uuid(), environment: z.enum(PROVIDER_ENVIRONMENTS) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { readCredentials, maskSecret } = await import("@/lib/billing/credentials.server");

    // Cada ambiente tem seu próprio conjunto de credenciais — nunca se misturam.
    const credentials = await readCredentials(data.providerId, data.environment);
    const { error } = await supabase
      .from("payment_providers")
      .update({
        environment: data.environment,
        configured: Boolean(credentials?.apiKey),
        connected: false,
        masked_identifier: maskSecret(credentials?.apiKey ?? null),
        last_test_ok: null,
        last_test_message: null,
      })
      .eq("id", data.providerId);
    if (error) throw new Error(error.message);
    await audit(supabase, userId, "provider.environment", data.providerId, null, { environment: data.environment });
    return { ok: true };
  });

/* ----------------------------- Provedor padrão ---------------------------- */

export const setDefaultPaymentProvider = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) =>
    z.object({ providerId: z.string().uuid(), reason: z.string().max(300).optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;

    const { data: target } = await supabase
      .from("payment_providers")
      .select("id, slug, name, configured, connected")
      .eq("id", data.providerId)
      .maybeSingle();
    if (!target) throw new Error("Provedor não encontrado.");
    if (!target.configured || !target.connected) {
      throw new Error("Configure e valide este provedor antes de defini-lo como padrão.");
    }

    const { data: current } = await supabase
      .from("payment_providers")
      .select("id, slug")
      .eq("is_default", true)
      .maybeSingle();
    if (current?.id === target.id) return { ok: true };

    if (current) {
      const { error } = await supabase.from("payment_providers").update({ is_default: false }).eq("id", current.id);
      if (error) throw new Error(error.message);
    }
    const { error } = await supabase
      .from("payment_providers")
      .update({ is_default: true, active: true })
      .eq("id", target.id);
    if (error) throw new Error(error.message);

    // O provedor padrão vale só para NOVAS assinaturas. Nenhum UPDATE em subscriptions.
    await supabase.from("billing_settings").update({ provider: target.slug, provider_connected: true }).eq("id", true);
    await supabase.from("payment_provider_history").insert({
      old_provider: current?.slug ?? null,
      new_provider: target.slug,
      admin_id: userId,
      reason: data.reason ?? null,
    });
    await audit(supabase, userId, "provider.default", target.id, { provider: current?.slug ?? null }, {
      provider: target.slug,
    });
    return { ok: true };
  });

export const setPaymentProviderActive = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ providerId: z.string().uuid(), active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { data: provider } = await supabase
      .from("payment_providers")
      .select("id, is_default")
      .eq("id", data.providerId)
      .maybeSingle();
    if (!provider) throw new Error("Provedor não encontrado.");
    if (provider.is_default && !data.active) throw new Error("Defina outro provedor padrão antes de desativar este.");
    const { error } = await supabase.from("payment_providers").update({ active: data.active }).eq("id", data.providerId);
    if (error) throw new Error(error.message);
    await audit(supabase, userId, "provider.active", data.providerId, null, { active: data.active });
    return { ok: true };
  });

/* ------------------------------ Logs de webhook --------------------------- */

export const listWebhookEvents = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data, error } = await supabase
      .from("billing_events")
      .select("id, provider, event_id, event_type, normalized_type, processed, processed_at, error_message, received_at, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return { rows: (data ?? []) as any[] };
  });

/* ------------------------------ Testar webhook ---------------------------- */

/** Dispara um ping assinado no próprio endpoint público para validar a rota. */
export const testWebhookEndpoint = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ providerId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { readCredentials } = await import("@/lib/billing/credentials.server");

    const { data: provider } = await supabase
      .from("payment_providers")
      .select("id, slug, environment")
      .eq("id", data.providerId)
      .maybeSingle();
    if (!provider) throw new Error("Provedor não encontrado.");

    const credentials = await readCredentials(provider.id, provider.environment);
    const baseUrl = process.env["PUBLIC_SITE_URL"] ?? "https://agency-ops-os.lovable.app";
    const url = `${baseUrl}/api/public/billing/webhooks/${provider.slug}`;

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-leadflow-ping": "1",
          ...(credentials?.webhookToken ? { "asaas-access-token": credentials.webhookToken } : {}),
        },
        body: JSON.stringify({ event: "PING" }),
      });
      return response.ok
        ? { ok: true, message: "Endpoint respondeu corretamente ao teste." }
        : { ok: false, message: `Endpoint respondeu ${response.status}.` };
    } catch {
      return { ok: false, message: "Não foi possível alcançar o endpoint de webhook." };
    }
  });
