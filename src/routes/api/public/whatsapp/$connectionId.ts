import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/whatsapp/$connectionId")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const uuid = /^[0-9a-f-]{36}$/i;
        if (!uuid.test(params.connectionId)) return new Response("invalid", { status: 400 });
        let payload: unknown = null;
        try {
          payload = await request.json();
        } catch {
          return new Response("invalid json", { status: 400 });
        }
        try {
          const { handleWebhook } = await import("@/lib/whatsapp/api.server");
          const result = await handleWebhook(params.connectionId, payload);
          return Response.json(result);
        } catch (e) {
          return Response.json({ ok: false, error: (e as Error).message }, { status: 200 });
        }
      },
      GET: async () => Response.json({ ok: true }),
    },
  },
});
