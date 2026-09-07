import { createFileRoute } from "@tanstack/react-router";

/**
 * Endpoint universal de webhooks de pagamento.
 *
 * A URL identifica o gateway (`/api/public/billing/webhooks/asaas`). O adapter
 * do provedor valida a autenticidade e normaliza o evento; o Billing Engine
 * recebe sempre o mesmo formato interno. Adicionar um gateway novo não exige
 * criar outro endpoint.
 */
export const Route = createFileRoute("/api/public/billing/webhooks/$provider")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const slug = params.provider;
        try {
          const { hasAdapter, getPaymentAdapter } = await import("@/lib/billing/provider");
          if (!hasAdapter(slug)) return new Response("Unknown provider", { status: 404 });

          const { readCredentialsBySlug } = await import("@/lib/billing/credentials.server");
          const found = await readCredentialsBySlug(slug);
          if (!found) return new Response("Provider not configured", { status: 404 });

          const body = await request.text();

          // Ping de teste disparado pelo próprio painel: valida rota + token,
          // sem gerar nenhum efeito financeiro.
          if (request.headers.get("x-leadflow-ping") === "1") {
            const token = request.headers.get("asaas-access-token") ?? request.headers.get("x-webhook-token");
            if (found.credentials?.webhookToken && token !== found.credentials.webhookToken) {
              return new Response("Invalid token", { status: 401 });
            }
            return Response.json({ ok: true, ping: true });
          }

          const adapter = getPaymentAdapter(slug);
          const event = await adapter.handleWebhook(
            { body, headers: request.headers },
            found.credentials ?? { apiKey: null, webhookToken: null, extra: {}, environment: "sandbox" },
          );

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { processNormalizedEvent } = await import("@/lib/billing/engine.server");
          const result = await processNormalizedEvent(supabaseAdmin as any, slug, event);
          return Response.json({ ok: true, ...result });
        } catch (error) {
          const message = (error as Error).message;
          if (message.includes("Token de webhook inválido")) return new Response("Unauthorized", { status: 401 });
          return new Response(JSON.stringify({ ok: false, error: message }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
