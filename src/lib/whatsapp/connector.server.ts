import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizePhone, providerPhone } from "./phone";
import type { ProviderCredentials, WhatsAppProvider } from "./provider";
import { ZapiProvider } from "./zapi.server";
import { WameProvider } from "./wame.server";

/* ------------------------------------------------------------------ */
/* Provider factory — o CRM nunca conhece o provedor concreto           */
/* ------------------------------------------------------------------ */

export async function getConnection(orgId: string) {
  const { data } = await supabaseAdmin
    .from("whatsapp_connections")
    .select("*")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export async function getCredentials(connectionId: string) {
  const { data } = await supabaseAdmin
    .from("whatsapp_connection_secrets")
    .select("credentials")
    .eq("connection_id", connectionId)
    .maybeSingle();
  return (data?.credentials ?? null) as ProviderCredentials | null;
}

export function providerFor(provider: string, creds: ProviderCredentials): WhatsAppProvider {
  switch (provider) {
    case "wame":
      return new WameProvider(creds);
    case "z-api":
    default:
      return new ZapiProvider(creds);
  }
}

export async function providerForOrg(orgId: string) {
  const connection = await getConnection(orgId);
  if (!connection) throw new Error("Nenhum WhatsApp conectado nesta organização");
  const creds = await getCredentials(connection.id);
  if (!creds?.instanceId) throw new Error("Credenciais da conexão não configuradas");
  return { connection, provider: providerFor(connection.provider, creds) };
}

/* ------------------------------------------------------------------ */
/* Logs / eventos                                                       */
/* ------------------------------------------------------------------ */

export async function logEvent(
  orgId: string,
  connectionId: string | null,
  eventType: string,
  opts: { status?: string; message?: string; payload?: unknown; providerEventId?: string; conversationId?: string } = {},
) {
  await supabaseAdmin.from("whatsapp_events").insert({
    organization_id: orgId,
    connection_id: connectionId,
    conversation_id: opts.conversationId ?? null,
    event_type: eventType,
    provider_event_id: opts.providerEventId ?? null,
    status: opts.status ?? "ok",
    message: opts.message ?? null,
    payload: (opts.payload ?? {}) as never,
  });
}

/* ------------------------------------------------------------------ */
/* Lead matching                                                        */
/* ------------------------------------------------------------------ */

export async function findLeadByPhone(orgId: string, phoneNormalized: string) {
  const { data: direct } = await supabaseAdmin
    .from("leads")
    .select("id, name, whatsapp")
    .eq("organization_id", orgId)
    .eq("phone_normalized", phoneNormalized)
    .limit(1)
    .maybeSingle();
  if (direct) return direct;

  const suffix = phoneNormalized.slice(-8);
  const { data: candidates } = await supabaseAdmin
    .from("leads")
    .select("id, name, whatsapp")
    .eq("organization_id", orgId)
    .not("whatsapp", "is", null)
    .limit(2000);
  const match = (candidates ?? []).find((l) => {
    const n = normalizePhone(l.whatsapp);
    return n && (n === phoneNormalized || n.slice(-8) === suffix);
  });
  if (match) {
    await supabaseAdmin.from("leads").update({ phone_normalized: phoneNormalized }).eq("id", match.id);
  }
  return match ?? null;
}

/* ------------------------------------------------------------------ */
/* Conversation service                                                 */
/* ------------------------------------------------------------------ */

export async function ensureConversation(
  orgId: string,
  rawPhone: string,
  opts: {
    name?: string | null;
    leadId?: string | null;
    connectionId?: string | null;
    assignedTo?: string | null;
    /** número já vindo do provedor em formato internacional (não aplicar DDI brasileiro) */
    fromProvider?: boolean;
  } = {},
) {
  const phone = opts.fromProvider ? providerPhone(rawPhone) : normalizePhone(rawPhone);
  if (!phone) throw new Error("Número de WhatsApp inválido");

  const connectionId = opts.connectionId ?? (await getConnection(orgId))?.id ?? null;
  const lead = opts.leadId
    ? { id: opts.leadId }
    : await findLeadByPhone(orgId, phone);

  let { data: contact } = await supabaseAdmin
    .from("whatsapp_contacts")
    .select("*")
    .eq("organization_id", orgId)
    .eq("phone_normalized", phone)
    .maybeSingle();

  if (!contact) {
    const { data, error } = await supabaseAdmin
      .from("whatsapp_contacts")
      .insert({
        organization_id: orgId,
        connection_id: connectionId,
        phone_normalized: phone,
        phone_display: rawPhone,
        name: opts.name ?? null,
        lead_id: lead?.id ?? null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    contact = data;
  } else {
    const patch: Record<string, unknown> = {};
    if (!contact.name && opts.name) patch["name"] = opts.name;
    if (!contact.lead_id && lead?.id) patch["lead_id"] = lead.id;
    if (Object.keys(patch).length) {
      await supabaseAdmin.from("whatsapp_contacts").update(patch as never).eq("id", contact.id);
      contact = { ...contact, ...patch } as typeof contact;
    }
  }

  let { data: conversation } = await supabaseAdmin
    .from("whatsapp_conversations")
    .select("*")
    .eq("organization_id", orgId)
    .eq("contact_id", contact!.id)
    .maybeSingle();

  if (!conversation) {
    const { data, error } = await supabaseAdmin
      .from("whatsapp_conversations")
      .insert({
        organization_id: orgId,
        connection_id: connectionId,
        contact_id: contact!.id,
        lead_id: contact!.lead_id,
        assigned_to: opts.assignedTo ?? null,
        status: "aguardando_primeiro_contato",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    conversation = data;
    await logEvent(orgId, connectionId, "conversation_created", { conversationId: data.id });
    if (data.lead_id) await addTimeline(orgId, data.lead_id, "whatsapp_conversation", "Conversa de WhatsApp criada");
  } else if (!conversation.lead_id && contact!.lead_id) {
    await supabaseAdmin.from("whatsapp_conversations").update({ lead_id: contact!.lead_id }).eq("id", conversation.id);
    conversation = { ...conversation, lead_id: contact!.lead_id };
  }

  return { contact: contact!, conversation: conversation! };
}

async function addTimeline(orgId: string, leadId: string, type: string, title: string, description?: string | null) {
  await supabaseAdmin.from("activities").insert({
    organization_id: orgId,
    lead_id: leadId,
    type,
    title,
    description: description ?? null,
  });
}

/* ------------------------------------------------------------------ */
/* Persistência de mensagens + inteligência de pipeline                 */
/* ------------------------------------------------------------------ */

type PersistArgs = {
  orgId: string;
  conversationId: string;
  contactId: string;
  leadId: string | null;
  direction: "incoming" | "outgoing";
  messageType: string;
  content: string | null;
  mediaUrl?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  providerMessageId?: string | null;
  status?: string;
  senderName?: string | null;
  sentBy?: string | null;
  sentAt?: string;
};

export async function persistMessage(args: PersistArgs) {
  const sentAt = args.sentAt ?? new Date().toISOString();
  const { data: message, error } = await supabaseAdmin
    .from("whatsapp_messages")
    .upsert(
      {
        organization_id: args.orgId,
        conversation_id: args.conversationId,
        contact_id: args.contactId,
        lead_id: args.leadId,
        provider_message_id: args.providerMessageId ?? null,
        direction: args.direction,
        message_type: args.messageType,
        content: args.content,
        media_url: args.mediaUrl ?? null,
        file_name: args.fileName ?? null,
        mime_type: args.mimeType ?? null,
        file_size: args.fileSize ?? null,
        status: args.status ?? (args.direction === "outgoing" ? "sent" : "delivered"),
        sender_name: args.senderName ?? null,
        sent_by: args.sentBy ?? null,
        sent_at: sentAt,
      },
      { onConflict: "organization_id,provider_message_id", ignoreDuplicates: false },
    )
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  const preview =
    args.content?.slice(0, 120) ??
    (args.messageType === "image"
      ? "📷 Imagem"
      : args.messageType === "audio"
        ? "🎤 Áudio"
        : args.messageType === "video"
          ? "🎬 Vídeo"
          : args.messageType === "document"
            ? `📎 ${args.fileName ?? "Documento"}`
            : "Mensagem");

  const { data: conversation } = await supabaseAdmin
    .from("whatsapp_conversations")
    .select("*")
    .eq("id", args.conversationId)
    .single();

  const patch: Record<string, unknown> = {
    last_message_at: sentAt,
    last_message_preview: preview,
  };

  if (args.direction === "outgoing") {
    patch["last_outbound_at"] = sentAt;
    if (!conversation?.first_contact_at) {
      patch["first_contact_at"] = sentAt;
      patch["status"] = "primeiro_contato";
    } else if (conversation.status !== "conversando" && conversation.status !== "agendamento") {
      patch["status"] = "aguardando_resposta";
    }
  } else {
    patch["last_inbound_at"] = sentAt;
    patch["unread_count"] = (conversation?.unread_count ?? 0) + 1;
    patch["status"] = conversation?.status === "agendamento" ? "agendamento" : "conversando";
  }

  await supabaseAdmin.from("whatsapp_conversations").update(patch as never).eq("id", args.conversationId);

  const leadId = args.leadId ?? conversation?.lead_id ?? null;
  if (leadId) {
    const icon = args.direction === "outgoing" ? "📤" : "📥";
    const label = args.mediaUrl ? "Arquivo" : "Mensagem";
    await addTimeline(
      args.orgId,
      leadId,
      args.direction === "outgoing" ? "whatsapp_message_sent" : "whatsapp_message_received",
      `${icon} ${label} ${args.direction === "outgoing" ? "enviado" : "recebido"} no WhatsApp`,
      args.content ?? args.fileName ?? null,
    );
    await applyPipelineIntelligence(args.orgId, leadId, args.direction, Boolean(conversation?.first_contact_at));
  }

  await logEvent(args.orgId, conversation?.connection_id ?? null, args.direction === "outgoing" ? "message_sent" : "message_received", {
    conversationId: args.conversationId,
    message: preview,
  });

  return message;
}

async function applyPipelineIntelligence(
  orgId: string,
  leadId: string,
  direction: "incoming" | "outgoing",
  hadFirstContact: boolean,
) {
  const now = new Date().toISOString();
  if (direction === "outgoing" && !hadFirstContact) {
    await supabaseAdmin
      .from("leads")
      .update({ next_action: "⏳ Aguardar resposta no WhatsApp", next_action_at: new Date(Date.now() + 4 * 3600000).toISOString() })
      .eq("id", leadId);
    await supabaseAdmin
      .from("tasks")
      .update({ status: "done", completed_at: now })
      .eq("lead_id", leadId)
      .eq("status", "pending")
      .ilike("title", "%contato%");
    await addTimeline(orgId, leadId, "first_contact_sent", "💬 Primeiro contato realizado pelo WhatsApp");
  }
  if (direction === "incoming") {
    const { pauseRunsForLead, applyReplyRules, triggerAutomation } = await import("@/lib/automation/engine.server");
    await pauseRunsForLead(orgId, leadId, "lead_replied");
    await applyReplyRules(orgId, leadId).catch(() => null);
    await triggerAutomation(orgId, "lead_replied", { leadId });
    await supabaseAdmin
      .from("tasks")
      .update({ status: "done", completed_at: now })
      .eq("lead_id", leadId)
      .eq("status", "pending")
      .ilike("title", "%aguardar resposta%");
    await supabaseAdmin
      .from("leads")
      .update({ next_action: "💬 Responder no WhatsApp", next_action_at: now })
      .eq("id", leadId);
  }
}

/* ------------------------------------------------------------------ */
/* Envio                                                                */
/* ------------------------------------------------------------------ */

export async function sendConversationMessage(
  orgId: string,
  userId: string,
  conversationId: string,
  payload: {
    text?: string;
    replyTo?: string | null;
    media?: { kind: "image" | "video" | "audio" | "document"; url: string; fileName?: string; mimeType?: string; fileSize?: number };
  },
) {
  const { data: conversation } = await supabaseAdmin
    .from("whatsapp_conversations")
    .select("*, whatsapp_contacts(phone_normalized, name)")
    .eq("id", conversationId)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!conversation) throw new Error("Conversa não encontrada");
  const phone = (conversation as any).whatsapp_contacts?.phone_normalized as string;

  const { connection, provider } = await providerForOrg(orgId);

  let providerMessageId: string | null = null;
  try {
    if (payload.media) {
      const result = await provider.sendMedia(phone, {
        kind: payload.media.kind,
        url: payload.media.url,
        ...(payload.media.fileName ? { fileName: payload.media.fileName } : {}),
        ...(payload.media.mimeType ? { mimeType: payload.media.mimeType } : {}),
        ...(payload.text ? { caption: payload.text } : {}),
      }, payload.replyTo ?? null);
      providerMessageId = result.providerMessageId;
    } else {
      const result = await provider.sendMessage(phone, payload.text ?? "", payload.replyTo ?? null);
      providerMessageId = result.providerMessageId;
    }
  } catch (e) {
    await logEvent(orgId, connection.id, "message_failed", {
      status: "error",
      message: (e as Error).message,
      conversationId,
    });
    throw e;
  }

  const { data: profile } = await supabaseAdmin.from("profiles").select("full_name").eq("id", userId).maybeSingle();

  return persistMessage({
    orgId,
    conversationId,
    contactId: conversation.contact_id,
    leadId: conversation.lead_id,
    direction: "outgoing",
    messageType: payload.media?.kind ?? "text",
    content: payload.text ?? null,
    mediaUrl: payload.media?.url ?? null,
    fileName: payload.media?.fileName ?? null,
    mimeType: payload.media?.mimeType ?? null,
    fileSize: payload.media?.fileSize ?? null,
    providerMessageId,
    status: "sent",
    senderName: profile?.full_name ?? null,
    sentBy: userId,
  });
}

/* ------------------------------------------------------------------ */
/* Follow-up automático (sem resposta)                                  */
/* ------------------------------------------------------------------ */

export async function markStaleConversations(orgId: string) {
  const connection = await getConnection(orgId);
  const hours = connection?.follow_up_hours ?? 48;
  const cutoff = new Date(Date.now() - hours * 3600000).toISOString();
  const { data: stale } = await supabaseAdmin
    .from("whatsapp_conversations")
    .select("id, lead_id, last_inbound_at, last_outbound_at")
    .eq("organization_id", orgId)
    .in("status", ["primeiro_contato", "aguardando_resposta"])
    .lt("last_message_at", cutoff);

  for (const c of stale ?? []) {
    if (c.last_inbound_at && c.last_outbound_at && c.last_inbound_at > c.last_outbound_at) continue;
    await supabaseAdmin.from("whatsapp_conversations").update({ status: "sem_resposta" }).eq("id", c.id);
    if (c.lead_id) {
      await supabaseAdmin.from("tasks").insert({
        organization_id: orgId,
        lead_id: c.lead_id,
        title: "Fazer follow-up no WhatsApp",
        type: "follow_up",
        due_at: new Date().toISOString(),
      });
      await addTimeline(orgId, c.lead_id, "whatsapp_no_reply", "🔴 Lead sem resposta no WhatsApp");
    }
  }
}

/* ------------------------------------------------------------------ */
/* Mídia                                                                */
/* ------------------------------------------------------------------ */

export async function signMedia(path: string | null) {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const { data } = await supabaseAdmin.storage.from("whatsapp-media").createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}

export async function uploadMedia(orgId: string, fileName: string, base64: string, mimeType: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const path = `${orgId}/${Date.now()}-${fileName.replace(/[^\w.\-]/g, "_")}`;
  const { error } = await supabaseAdmin.storage
    .from("whatsapp-media")
    .upload(path, bytes, { contentType: mimeType, upsert: false });
  if (error) throw new Error(error.message);
  const signed = await signMedia(path);
  return { path, url: signed!, size: bytes.length };
}
