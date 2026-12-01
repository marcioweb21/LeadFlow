/**
 * FlowClean — avisos (Web Push) ao higienizador sobre os serviços dele:
 *  - ao ser agendado / remarcado / passado para ele;
 *  - lembretes 1 dia, 2 horas e 30 minutos antes do início.
 *
 * Os lembretes são disparados por `runReminders`, chamado a cada ~5 minutos
 * pelo endpoint /api/public/flowclean/reminders (agendado no Supabase).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { pushToUser } from "@/lib/notifications/service.server";

const TZ = "America/Sao_Paulo";
const MIN = 60_000;
/** Tolerância: o lembrete só sai até 15 min depois da hora marcada (evita aviso atrasado/errado). */
const GRACE_MS = 15 * MIN;

type Kind = "1d" | "2h" | "30m";
const KINDS: { kind: Kind; offsetMs: number; title: string }[] = [
  { kind: "1d", offsetMs: 24 * 60 * MIN, title: "Serviço amanhã" },
  { kind: "2h", offsetMs: 2 * 60 * MIN, title: "Serviço em 2 horas" },
  { kind: "30m", offsetMs: 30 * MIN, title: "Serviço em 30 minutos" },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => supabaseAdmin as any;

function when(iso: string) {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  }).format(d);
  const time = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
  return { day, time };
}

type ServiceRow = {
  id: string;
  cleaner_id: string | null;
  scheduled_start: string;
  service_type_name: string;
  status: string;
  postponed_without_date: boolean;
  customer: { name: string } | null;
};

async function cleanerUserId(cleanerId: string): Promise<string | null> {
  const { data } = await db()
    .from("fc_cleaners")
    .select("user_id, status")
    .eq("id", cleanerId)
    .maybeSingle();
  return data && data.status === "active" ? ((data.user_id as string | null) ?? null) : null;
}

/** Avisa o higienizador que um serviço foi agendado para ele ou remarcado. */
export async function notifyCleanerOfService(
  serviceId: string,
  reason: "assigned" | "rescheduled",
): Promise<void> {
  const { data } = await db()
    .from("fc_services")
    .select(
      "id, cleaner_id, scheduled_start, service_type_name, status, postponed_without_date, customer:fc_customers(name)",
    )
    .eq("id", serviceId)
    .maybeSingle();
  const s = data as ServiceRow | null;
  if (!s?.cleaner_id || s.status === "finished" || s.postponed_without_date) return;
  const userId = await cleanerUserId(s.cleaner_id);
  if (!userId) return;
  const w = when(s.scheduled_start);
  await pushToUser(userId, {
    title: reason === "assigned" ? "Novo serviço agendado" : "Serviço reagendado",
    body: `${s.service_type_name}${s.customer?.name ? ` • ${s.customer.name}` : ""} — ${w.day} às ${w.time}`,
    url: `/flowclean/app/servico/${s.id}`,
    tag: `fc-${s.id}-${reason}`,
    priority: "high",
  });
}

/** Mesmo aviso, sem nunca derrubar a ação que o disparou (salvar o serviço). */
export async function notifyCleanerOfServiceSafe(
  serviceId: string,
  reason: "assigned" | "rescheduled",
) {
  try {
    await notifyCleanerOfService(serviceId, reason);
  } catch (error) {
    console.error("[flowclean-push]", (error as Error).message);
  }
}

/** Envia os lembretes que estão no horário. Seguro para rodar várias vezes. */
export async function runReminders(nowMs = Date.now()) {
  const horizon = new Date(nowMs + 25 * 60 * MIN).toISOString();
  const { data, error } = await db()
    .from("fc_services")
    .select(
      "id, cleaner_id, scheduled_start, service_type_name, status, postponed_without_date, customer:fc_customers(name)",
    )
    .not("cleaner_id", "is", null)
    .eq("postponed_without_date", false)
    .eq("status", "not_started")
    .gte("scheduled_start", new Date(nowMs).toISOString())
    .lte("scheduled_start", horizon);
  if (error) throw new Error(error.message);
  const services = (data ?? []) as ServiceRow[];

  let sent = 0;
  let skipped = 0;
  for (const s of services) {
    const startMs = new Date(s.scheduled_start).getTime();
    const due = KINDS.find((k) => {
      const at = startMs - k.offsetMs;
      return nowMs >= at && nowMs < at + GRACE_MS && nowMs < startMs;
    });
    if (!due || !s.cleaner_id) continue;

    // Reserva o envio antes (chave única): duas execuções ao mesmo tempo não duplicam.
    const { error: claimError } = await db().from("fc_reminder_log").insert({
      service_id: s.id,
      kind: due.kind,
      scheduled_start: s.scheduled_start,
      cleaner_id: s.cleaner_id,
    });
    if (claimError) {
      if (claimError.code !== "23505") console.error("[flowclean-reminder]", claimError.message);
      skipped += 1;
      continue;
    }

    const userId = await cleanerUserId(s.cleaner_id);
    if (!userId) continue;
    const w = when(s.scheduled_start);
    const result = await pushToUser(userId, {
      title: due.title,
      body: `${s.service_type_name}${s.customer?.name ? ` • ${s.customer.name}` : ""} — ${w.day} às ${w.time}`,
      url: `/flowclean/app/servico/${s.id}`,
      tag: `fc-${s.id}-${due.kind}`,
      priority: due.kind === "1d" ? "normal" : "high",
    });
    sent += result.sent > 0 ? 1 : 0;
  }
  return { checked: services.length, sent, skipped };
}
