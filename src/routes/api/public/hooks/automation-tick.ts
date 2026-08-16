import { createFileRoute } from "@tanstack/react-router";

/** Cron: processa a fila de automações (esperas, envios, lembretes). */
export const Route = createFileRoute("/api/public/hooks/automation-tick")({
  server: {
    handlers: {
      POST: async () => {
        const { processDueJobs } = await import("@/lib/automation/engine.server");
        const result = await processDueJobs(40);
        return Response.json({ ok: true, ...result });
      },
      GET: async () => {
        const { processDueJobs } = await import("@/lib/automation/engine.server");
        const result = await processDueJobs(40);
        return Response.json({ ok: true, ...result });
      },
    },
  },
});
