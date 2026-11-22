import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/whatsapp/$connectionId")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const uuid = /^[0-9a-f-]{36}$/i;
        if (!uuid.test(params.connectionId)) return new Response("invalid", { status: 400 });
        const secret = new URL(request.url).searchParams.get("s");
        let payload: unknown = null;
        try {
          payload = await request.json();
        } catch {
          return new Response("invalid json", { status: 400 });
        }
        try {
          const { handleWebhook } = await import("@/lib/whatsapp/api.server");
          const result = await handleWebhook(params.connectionId, payload, secret);
          if (!result.ok && "reason" in result && result.reason === "unauthorized") {
            return new Response("unauthorized", { status: 401 });
          }
          return Response.json(result);
        } catch (e) {
          // Detalhes só no log do servidor; o provedor recebe uma resposta genérica.
          console.error("[whatsapp-webhook]", (e as Error).message);
          return Response.json({ ok: false, error: "internal" }, { status: 500 });
        }
      },
      GET: async () => Response.json({ ok: true }),
    },
  },
});
