/**
 * Acesso às credenciais dos gateways.
 *
 * As chaves ficam em `payment_provider_credentials`, uma tabela sem nenhum
 * acesso pela Data API (policy deny-all). Somente este módulo — executado no
 * servidor com a chave de serviço — consegue ler ou gravar. Nada aqui pode ser
 * exportado para o frontend.
 */
import type { ProviderCredentials, ProviderEnvironment } from "./provider";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Mostra apenas os quatro últimos caracteres. Nunca devolve a chave inteira. */
export function maskSecret(value: string | null | undefined) {
  if (!value) return null;
  const tail = value.slice(-4);
  return `${"•".repeat(20)}${tail}`;
}

export async function readCredentials(
  providerId: string,
  environment: ProviderEnvironment,
): Promise<ProviderCredentials | null> {
  const db = await admin();
  const { data } = await db
    .from("payment_provider_credentials")
    .select("api_key, webhook_token, extra")
    .eq("provider_id", providerId)
    .eq("environment", environment)
    .maybeSingle();
  if (!data) return null;
  return {
    apiKey: data.api_key ?? null,
    webhookToken: data.webhook_token ?? null,
    extra: (data.extra ?? {}) as Record<string, unknown>,
    environment,
  };
}

export async function readCredentialsBySlug(slug: string) {
  const db = await admin();
  const { data: provider } = await db
    .from("payment_providers")
    .select("id, slug, environment")
    .eq("slug", slug)
    .maybeSingle();
  if (!provider) return null;
  const credentials = await readCredentials(provider.id, provider.environment as ProviderEnvironment);
  return { provider, credentials };
}

export async function writeCredentials(input: {
  providerId: string;
  environment: ProviderEnvironment;
  apiKey?: string | null;
  webhookToken?: string | null;
}) {
  const db = await admin();
  const current = await readCredentials(input.providerId, input.environment);
  const apiKey = input.apiKey === undefined || input.apiKey === "" ? (current?.apiKey ?? null) : input.apiKey;
  const webhookToken =
    input.webhookToken === undefined || input.webhookToken === ""
      ? (current?.webhookToken ?? null)
      : input.webhookToken;

  const { error } = await db.from("payment_provider_credentials").upsert(
    {
      provider_id: input.providerId,
      environment: input.environment,
      api_key: apiKey,
      webhook_token: webhookToken,
    },
    { onConflict: "provider_id,environment" },
  );
  if (error) throw new Error(error.message);
  return { apiKey, webhookToken };
}
