/**
 * Billing Engine — consome apenas eventos internos normalizados.
 *
 * Qualquer gateway chega aqui no mesmo formato (`NormalizedEvent`), então este
 * arquivo nunca precisa mudar quando um novo provedor é adicionado.
 * Idempotência: `billing_events` tem UNIQUE (provider, event_id); se o mesmo
 * evento chegar duas vezes, o segundo é descartado antes de qualquer efeito.
 */
import type { InternalEventType, NormalizedEvent } from "./provider";

type Db = any;

const PAYMENT_STATUS: Partial<Record<InternalEventType, string>> = {
  "payment.created": "pending",
  "payment.pending": "pending",
  "payment.confirmed": "confirmed",
  "payment.received": "received",
  "payment.overdue": "overdue",
  "payment.refunded": "refunded",
  "payment.canceled": "canceled",
  "payment.failed": "failed",
};

const SUBSCRIPTION_STATUS: Partial<Record<InternalEventType, string>> = {
  "subscription.activated": "active",
  "subscription.past_due": "past_due",
  "subscription.canceled": "canceled",
  "subscription.expired": "expired",
};

export async function processNormalizedEvent(db: Db, providerSlug: string, event: NormalizedEvent) {
  // 1) Registro idempotente. Conflito = evento repetido, nada é reprocessado.
  const { data: inserted, error: insertError } = await db
    .from("billing_events")
    .insert({
      provider: providerSlug,
      event_id: event.eventId,
      event_type: event.providerEventType,
      normalized_type: event.type,
      payload: event.payload,
      processed: false,
    })
    .select("id")
    .maybeSingle();

  if (insertError) {
    if (String(insertError.code) === "23505") return { duplicated: true, processed: false };
    throw new Error(insertError.message);
  }

  const eventRowId = inserted?.id as string | undefined;

  try {
    if (event.type) {
      await applyEffects(db, providerSlug, event);
    }
    await db
      .from("billing_events")
      .update({ processed: true, processed_at: new Date().toISOString() })
      .eq("id", eventRowId);
    await db
      .from("payment_providers")
      .update({ last_event_at: new Date().toISOString(), last_event_type: event.providerEventType })
      .eq("slug", providerSlug);
    return { duplicated: false, processed: true };
  } catch (error) {
    await db
      .from("billing_events")
      .update({ processed: false, error_message: (error as Error).message.slice(0, 500) })
      .eq("id", eventRowId);
    throw error;
  }
}

async function applyEffects(db: Db, providerSlug: string, event: NormalizedEvent) {
  const type = event.type!;

  if (type.startsWith("payment.") && event.providerPaymentId) {
    const status = PAYMENT_STATUS[type];
    const patch: Record<string, unknown> = { status };
    if (type === "payment.received" || type === "payment.confirmed") {
      patch['paid_at'] = event.paidAt ?? new Date().toISOString();
    }
    if (type === "payment.overdue") patch['overdue_at'] = new Date().toISOString();

    const { data: existing } = await db
      .from("billing_payments")
      .select("id, subscription_id, organization_id")
      .eq("provider", providerSlug)
      .eq("provider_payment_id", event.providerPaymentId)
      .maybeSingle();

    if (existing) {
      await db.from("billing_payments").update(patch).eq("id", existing.id);
    } else {
      const { data: sub } = event.providerSubscriptionId
        ? await db
            .from("subscriptions")
            .select("id, organization_id, plan_id")
            .eq("provider", providerSlug)
            .eq("provider_subscription_id", event.providerSubscriptionId)
            .maybeSingle()
        : { data: null };
      if (sub) {
        await db.from("billing_payments").insert({
          organization_id: sub.organization_id,
          subscription_id: sub.id,
          plan_id: sub.plan_id,
          provider: providerSlug,
          provider_payment_id: event.providerPaymentId,
          amount: event.amount ?? 0,
          status: status ?? "pending",
          payment_method: event.method ?? null,
          due_date: event.dueDate ?? null,
          ...patch,
        });
      }
    }
  }

  const subscriptionStatus = SUBSCRIPTION_STATUS[type] ?? (type === "payment.received" ? "active" : undefined);
  if (subscriptionStatus && event.providerSubscriptionId) {
    const patch: Record<string, unknown> = { status: subscriptionStatus };
    if (subscriptionStatus === "active") patch['grace_period_until'] = null;
    if (subscriptionStatus === "canceled") patch['canceled_at'] = new Date().toISOString();
    await db
      .from("subscriptions")
      .update(patch)
      .eq("provider", providerSlug)
      .eq("provider_subscription_id", event.providerSubscriptionId);
  }
}
