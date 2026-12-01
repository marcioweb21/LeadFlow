import { createFileRoute } from "@tanstack/react-router";

/** Comparação em tempo constante para o segredo do agendador. */
function sameSecret(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function handle(request: Request) {
  const secret = process.env["CRON_SECRET"];
  if (!secret) return new Response("CRON_SECRET não configurado", { status: 503 });
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const header = request.headers.get("x-cron-secret") ?? "";
  if (!sameSecret(bearer, secret) && !sameSecret(header, secret))
    return new Response("unauthorized", { status: 401 });
  try {
    const { runReminders } = await import("@/lib/flowclean/reminders.server");
    return Response.json({ ok: true, ...(await runReminders()) });
  } catch (e) {
    console.error("[flowclean-reminders]", (e as Error).message);
    return Response.json({ ok: false, error: "internal" }, { status: 500 });
  }
}

/**
 * Chamado a cada ~5 min pelo agendador (pg_cron no Supabase ou Vercel Cron).
 * Exige o segredo CRON_SECRET; sem ele nada é enviado.
 */
export const Route = createFileRoute("/api/public/flowclean/reminders")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
