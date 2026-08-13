/**
 * Conversões comerciais (VENDA).
 *
 * Uma venda é registrada quando o lead entra numa etapa cujo `stage_type` é `venda`
 * — nunca por causa do nome da etapa. Cada venda tem um identificador único
 * (`conversion_id`) usado como `event_id` no envio Purchase para a Conversions API,
 * garantindo deduplicação em reprocessamentos.
 */

type Client = any;

type StageRow = { id: string; name: string; stage_type: string };

export type SaleResult = {
  created: boolean;
  conversionId: string | null;
  value: number | null;
  metaStatus: string | null;
};

const LEAD_FIELDS =
  "id, name, email, whatsapp, owner_id, pipeline_id, quiz_id, funnel_id, funnel_name, segment, source, deal_value, pixel_id, utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, landing_page";

/** Registra (ou atualiza) a venda de um lead. Nunca cria duas conversões ativas. */
export async function registerSaleConversion(params: {
  supabase: Client;
  orgId: string;
  leadId: string;
  stage: StageRow;
  previousStageId?: string | null;
  actorId?: string | null;
  dealValue?: number | null;
}): Promise<SaleResult> {
  const { supabase, orgId, leadId, stage } = params;

  const { data: lead } = await supabase.from("leads").select(LEAD_FIELDS).eq("id", leadId).maybeSingle();
  if (!lead) throw new Error("Lead não encontrado");

  const value =
    params.dealValue !== undefined && params.dealValue !== null
      ? Number(params.dealValue)
      : lead.deal_value !== null && lead.deal_value !== undefined
        ? Number(lead.deal_value)
        : null;

  const { data: existing } = await supabase
    .from("conversions")
    .select("id, value, meta_status")
    .eq("lead_id", leadId)
    .eq("status", "won")
    .maybeSingle();

  // Já existe venda ativa: apenas atualiza os dados, sem gerar nova conversão nem novo Purchase.
  if (existing) {
    await supabase
      .from("conversions")
      .update({ value, stage_id: stage.id, currency: "BRL" })
      .eq("id", existing.id);
    return { created: false, conversionId: existing.id, value, metaStatus: existing.meta_status ?? null };
  }

  const { data: conversion, error } = await supabase
    .from("conversions")
    .insert({
      organization_id: orgId,
      lead_id: leadId,
      pipeline_id: lead.pipeline_id ?? null,
      stage_id: stage.id,
      previous_stage_id: params.previousStageId ?? null,
      funnel_id: lead.funnel_id ?? lead.quiz_id ?? null,
      funnel_name: lead.funnel_name ?? null,
      quiz_id: lead.quiz_id ?? null,
      segment: lead.segment ?? null,
      value,
      currency: "BRL",
      occurred_at: new Date().toISOString(),
      owner_id: params.actorId ?? lead.owner_id ?? null,
      source: lead.source ?? null,
      utm_source: lead.utm_source ?? null,
      utm_medium: lead.utm_medium ?? null,
      utm_campaign: lead.utm_campaign ?? null,
      utm_content: lead.utm_content ?? null,
      utm_term: lead.utm_term ?? null,
      fbclid: lead.fbclid ?? null,
      pixel_id: lead.pixel_id ?? null,
      status: "won",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  // Purchase via Conversions API — event_id = conversion_id (deduplicação/reprocessamento).
  let metaStatus: string | null = null;
  try {
    const { sendMetaCapiEvent } = await import("@/lib/meta.server");
    const res = await sendMetaCapiEvent({
      orgId,
      eventName: "Purchase",
      eventId: conversion.id,
      pixelId: lead.pixel_id ?? null,
      eventSourceUrl: lead.landing_page ?? null,
      actionSource: "system_generated",
      value,
      currency: "BRL",
      user: { email: lead.email, phone: lead.whatsapp, name: lead.name },
      custom: {
        content_name: lead.funnel_name ?? "Pipeline",
        segment: lead.segment ?? null,
        lead_id: lead.id,
        utm_campaign: lead.utm_campaign ?? null,
      },
    });
    metaStatus = res.sent ? "sent" : (res.error ?? "error");
  } catch (e) {
    metaStatus = (e as Error).message;
  }
  await supabase
    .from("conversions")
    .update({ meta_status: metaStatus, meta_sent_at: metaStatus === "sent" ? new Date().toISOString() : null })
    .eq("id", conversion.id);

  await supabase.from("activities").insert({
    organization_id: orgId,
    lead_id: leadId,
    actor_id: params.actorId ?? null,
    type: "sale_registered",
    title: value ? `Venda registrada — R$ ${value.toLocaleString("pt-BR")}` : "Venda registrada",
    description: JSON.stringify({
      conversion_id: conversion.id,
      value,
      currency: "BRL",
      stage_id: stage.id,
      stage_name: stage.name,
      segment: lead.segment ?? null,
      funnel_id: lead.funnel_id ?? lead.quiz_id ?? null,
      meta_status: metaStatus,
      occurred_at: new Date().toISOString(),
    }),
  });

  return { created: true, conversionId: conversion.id, value, metaStatus };
}

/** Reverte a venda quando o lead sai da etapa de conversão. Nunca dispara evento na Meta. */
export async function revertSaleConversion(params: {
  supabase: Client;
  orgId: string;
  leadId: string;
  newStageId: string | null;
  newStageName?: string | null;
  previousStageName?: string | null;
  actorId?: string | null;
  reason?: string | null;
}): Promise<{ reverted: boolean }> {
  const { supabase, orgId, leadId } = params;
  const { data: existing } = await supabase
    .from("conversions")
    .select("id, value")
    .eq("lead_id", leadId)
    .eq("status", "won")
    .maybeSingle();
  if (!existing) return { reverted: false };

  await supabase
    .from("conversions")
    .update({
      status: "reverted",
      reverted_at: new Date().toISOString(),
      revert_reason: params.reason ?? null,
      revert_stage_id: params.newStageId,
    })
    .eq("id", existing.id);

  await supabase.from("activities").insert({
    organization_id: orgId,
    lead_id: leadId,
    actor_id: params.actorId ?? null,
    type: "sale_reverted",
    title: "Venda cancelada/revertida",
    description: JSON.stringify({
      conversion_id: existing.id,
      value: existing.value,
      reason: params.reason ?? null,
      from_stage_name: params.previousStageName ?? null,
      to_stage_name: params.newStageName ?? null,
      reverted_at: new Date().toISOString(),
      actor_id: params.actorId ?? null,
    }),
  });

  return { reverted: true };
}
