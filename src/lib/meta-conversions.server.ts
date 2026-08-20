/**
 * Camada ÚNICA de conversões Meta.
 *
 * Toda conversão nasce aqui: nenhuma outra parte do sistema envia evento de
 * conversão para a Meta. O disparo acontece somente quando um lead ENTRA numa
 * etapa que possui evento configurado e ativo (`pipeline_meta_events`).
 *
 * Deduplicação: `meta_conversion_log` tem unique (lead_id, stage_id, event_name).
 * O mesmo lead entrando novamente na mesma etapa não gera novo evento.
 */

export type ProcessResult = { sent: string[]; skipped: string[] };

type ConfigRow = {
  id: string;
  event_name: string;
  value_mode: string;
  fixed_value: number | null;
  currency: string | null;
};

function resolveValue(config: ConfigRow, dealValue: number | null): number | null {
  if (config.value_mode === "deal") return dealValue;
  if (config.value_mode === "fixed") return config.fixed_value !== null ? Number(config.fixed_value) : null;
  return null;
}

/**
 * Processa as conversões configuradas para a etapa em que o lead acabou de entrar.
 * Origem irrelevante (manual, automação, webhook): a regra é sempre a mesma.
 */
export async function processMetaConversion(params: {
  orgId: string;
  leadId: string;
  stageId: string;
  dealValue?: number | null;
}): Promise<ProcessResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const result: ProcessResult = { sent: [], skipped: [] };

  const { data: configs } = await supabaseAdmin
    .from("pipeline_meta_events")
    .select("id, event_name, value_mode, fixed_value, currency")
    .eq("organization_id", params.orgId)
    .eq("stage_id", params.stageId)
    .eq("is_active", true);
  if (!configs || configs.length === 0) return result;

  const { data: lead } = await supabaseAdmin
    .from("leads")
    .select("id, name, email, whatsapp, deal_value, pixel_id, landing_page, segment, funnel_name, utm_campaign")
    .eq("id", params.leadId)
    .maybeSingle();
  if (!lead) return result;

  const dealValue =
    params.dealValue !== undefined && params.dealValue !== null
      ? Number(params.dealValue)
      : lead.deal_value !== null && lead.deal_value !== undefined
        ? Number(lead.deal_value)
        : null;

  const { sendMetaCapiEvent } = await import("@/lib/meta.server");

  for (const config of configs as ConfigRow[]) {
    const value = resolveValue(config, dealValue);
    const currency = config.currency ?? "BRL";

    // Evento monetário sem valor real: nunca inventar valor — não envia.
    const { isMonetaryEvent } = await import("@/lib/meta-events");
    if (isMonetaryEvent(config.event_name) && !(typeof value === "number" && Number.isFinite(value) && value > 0)) {
      result.skipped.push(`${config.event_name}:sem_valor`);
      continue;
    }

    const eventId = `${config.event_name}-${params.leadId}-${params.stageId}`;

    // Deduplicação atômica: o unique constraint impede um segundo envio.
    const { data: logRow, error: logError } = await supabaseAdmin
      .from("meta_conversion_log")
      .insert({
        organization_id: params.orgId,
        lead_id: params.leadId,
        stage_id: params.stageId,
        event_name: config.event_name,
        event_id: eventId,
        status: "pending",
        value,
        currency,
      })
      .select("id")
      .maybeSingle();
    if (logError || !logRow) {
      result.skipped.push(`${config.event_name}:duplicado`);
      continue;
    }

    let status = "sent";
    let error: string | null = null;
    try {
      const res = await sendMetaCapiEvent({
        orgId: params.orgId,
        eventName: config.event_name as never,
        eventId,
        pixelId: lead.pixel_id ?? null,
        eventSourceUrl: lead.landing_page ?? null,
        actionSource: "system_generated",
        value,
        currency,
        user: { email: lead.email, phone: lead.whatsapp, name: lead.name },
        custom: {
          content_name: lead.funnel_name ?? "Pipeline",
          segment: lead.segment ?? null,
          lead_id: lead.id,
          utm_campaign: lead.utm_campaign ?? null,
        },
      });
      if (!res.sent) {
        status = "failed";
        error = res.error ?? "erro";
      }
    } catch (e) {
      status = "failed";
      error = (e as Error).message;
    }

    await supabaseAdmin.from("meta_conversion_log").update({ status, error }).eq("id", logRow.id);
    if (status === "sent") result.sent.push(config.event_name);
    else result.skipped.push(`${config.event_name}:${error}`);
  }

  return result;
}
