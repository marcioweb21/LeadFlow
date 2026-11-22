import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizePhone, providerPhone } from "./phone";
import {
  ensureConversation,
  getConnection,
  getCredentials,
  logEvent,
  markStaleConversations,
  providerFor,
  providerForOrg,
  sendConversationMessage,
  signMedia,
  uploadMedia,
} from "./connector.server";

const PUBLIC_FIELDS =
  "id, provider, phone_number, display_name, status, session_status, device_info, connected_at, last_sync_at, last_seen, follow_up_hours, created_at";

/**
 * Segredo do webhook: HMAC-SHA256(token do provedor, connectionId), em hex.
 * Vai na query string (`?s=`) da URL registrada no provedor e é conferido a
 * cada chamada. Não exige coluna nova: depende só das credenciais já guardadas.
 */
async function webhookSecret(creds: { token?: string | null }, connectionId: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(creds.token ?? "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(connectionId));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function loadConnectionState(orgId: string) {
  const connection = await getConnection(orgId);
  if (!connection) return null;

  // atualiza status junto ao provedor (nunca expõe credenciais)
  try {
    const creds = await getCredentials(connection.id);
    if (creds) {
      const provider = providerFor(connection.provider, creds);
      const status = await provider.getConnectionStatus();
      await supabaseAdmin
        .from("whatsapp_connections")
        .update({
          status: status.status,
          session_status: status.session ?? connection.session_status,
          phone_number: status.phoneNumber ?? connection.phone_number,
          display_name: status.displayName ?? connection.display_name,
          device_info: status.device ?? connection.device_info,
          last_seen: new Date().toISOString(),
          connected_at: status.connected ? (connection.connected_at ?? new Date().toISOString()) : connection.connected_at,
        })
        .eq("id", connection.id);
    }
  } catch (e) {
    await logEvent(orgId, connection.id, "status_check_failed", { status: "error", message: (e as Error).message });
  }

  const { data } = await supabaseAdmin
    .from("whatsapp_connections")
    .select(PUBLIC_FIELDS)
    .eq("id", connection.id)
    .single();
  return data;
}

export async function createConnection(
  orgId: string,
  userId: string,
  input: {
    provider: "z-api" | "wame";
    instanceId: string;
    token: string;
    clientToken?: string | undefined;
    baseUrl?: string | undefined;
  },
  origin: string,
) {
  const existing = await getConnection(orgId);
  let connectionId = existing?.id;

  if (!connectionId) {
    const { data, error } = await supabaseAdmin
      .from("whatsapp_connections")
      .insert({
        organization_id: orgId,
        provider: input.provider,
        external_instance_id: input.instanceId,
        status: "connecting",
        session_status: "pending",
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    connectionId = data.id;
  } else {
    await supabaseAdmin
      .from("whatsapp_connections")
      .update({ provider: input.provider, external_instance_id: input.instanceId, status: "connecting" })
      .eq("id", connectionId);
  }

  await supabaseAdmin.from("whatsapp_connection_secrets").upsert({
    connection_id: connectionId!,
    organization_id: orgId,
    credentials: {
      instanceId: input.instanceId,
      token: input.token,
      clientToken: input.clientToken ?? null,
      baseUrl: input.baseUrl ?? null,
    } as never,
    updated_at: new Date().toISOString(),
  });

  const provider = providerFor(input.provider, input);
  const secret = await webhookSecret({ token: input.token }, connectionId!);
  const webhookUrl = `${origin}/api/public/whatsapp/${connectionId}?s=${secret}`;
  await provider.registerWebhooks(webhookUrl).catch(() => null);
  await logEvent(orgId, connectionId!, "connection_created", { message: "Instância vinculada" });

  return loadConnectionState(orgId);
}

export async function fetchQr(orgId: string) {
  const connection = await getConnection(orgId);
  if (!connection) return { image: null, connected: false };
  const creds = await getCredentials(connection.id);
  if (!creds) return { image: null, connected: false };
  const provider = providerFor(connection.provider, creds);
  const qr = await provider.getQRCode();
  if (qr.connected) await loadConnectionState(orgId);
  return qr;
}

export async function disconnect(orgId: string) {
  const { connection, provider } = await providerForOrg(orgId);
  await provider.disconnect().catch(() => null);
  await supabaseAdmin
    .from("whatsapp_connections")
    .update({ status: "disconnected", session_status: "closed" })
    .eq("id", connection.id);
  await logEvent(orgId, connection.id, "disconnected", { message: "Desconectado pelo usuário" });
  return { ok: true };
}

/* ---------------- Conversas ---------------- */

export async function fetchConversations(orgId: string, userId: string, filter: string, search: string) {
  await markStaleConversations(orgId).catch(() => null);

  let query = supabaseAdmin
    .from("whatsapp_conversations")
    .select(
      "id, status, unread_count, assigned_to, last_message_preview, last_message_at, lead_id, whatsapp_contacts(id, name, phone_normalized, avatar_url), leads(id, name, company)",
    )
    .eq("organization_id", orgId)
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(200);

  if (filter === "nao_lidas") query = query.gt("unread_count", 0);
  else if (filter === "minhas") query = query.eq("assigned_to", userId);
  else if (filter === "sem_responsavel") query = query.is("assigned_to", null);
  else if (["aguardando_resposta", "conversando", "sem_resposta", "encerrada"].includes(filter)) query = query.eq("status", filter);

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const term = search.trim().toLowerCase();
  const rows = (data ?? []).filter((c: any) => {
    if (!term) return true;
    return (
      (c.whatsapp_contacts?.name ?? "").toLowerCase().includes(term) ||
      (c.whatsapp_contacts?.phone_normalized ?? "").includes(term.replace(/\D/g, "")) ||
      (c.leads?.name ?? "").toLowerCase().includes(term)
    );
  });
  return rows;
}

export async function fetchConversation(orgId: string, conversationId: string) {
  const { data: conversation, error } = await supabaseAdmin
    .from("whatsapp_conversations")
    .select(
      "id, status, unread_count, assigned_to, lead_id, contact_id, first_contact_at, last_inbound_at, whatsapp_contacts(id, name, phone_normalized, avatar_url)",
    )
    .eq("organization_id", orgId)
    .eq("id", conversationId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!conversation) throw new Error("Conversa não encontrada");

  const { data: messages } = await supabaseAdmin
    .from("whatsapp_messages")
    .select("id, direction, message_type, content, media_url, file_name, mime_type, file_size, status, sender_name, sent_at")
    .eq("conversation_id", conversationId)
    .order("sent_at")
    .limit(500);

  const withMedia = await Promise.all(
    (messages ?? []).map(async (m) => ({ ...m, media_url: await signMedia(m.media_url) })),
  );

  let lead: any = null;
  if (conversation.lead_id) {
    const { data } = await supabaseAdmin
      .from("leads")
      .select(
        "id, name, company, whatsapp, email, score, classification, source, next_action, next_action_at, meeting_at, stage_id, owner_id, deal_value",
      )
      .eq("id", conversation.lead_id)
      .maybeSingle();
    lead = data;
    if (lead?.stage_id) {
      const { data: stage } = await supabaseAdmin
        .from("pipeline_stages")
        .select("id, name, color, key")
        .eq("id", lead.stage_id)
        .maybeSingle();
      lead.stage = stage;
    }
  }

  return { conversation, messages: withMedia, lead };
}

export async function linkLead(orgId: string, conversationId: string, leadId: string) {
  const { data: conversation } = await supabaseAdmin
    .from("whatsapp_conversations")
    .select("id, contact_id, whatsapp_contacts(phone_normalized)")
    .eq("organization_id", orgId)
    .eq("id", conversationId)
    .maybeSingle();
  if (!conversation) throw new Error("Conversa não encontrada");

  await supabaseAdmin.from("whatsapp_conversations").update({ lead_id: leadId }).eq("id", conversationId);
  await supabaseAdmin.from("whatsapp_contacts").update({ lead_id: leadId }).eq("id", conversation.contact_id);
  await supabaseAdmin.from("whatsapp_messages").update({ lead_id: leadId }).eq("conversation_id", conversationId);
  const phone = (conversation as any).whatsapp_contacts?.phone_normalized ?? null;
  if (phone) await supabaseAdmin.from("leads").update({ phone_normalized: phone }).eq("id", leadId);
  await supabaseAdmin.from("activities").insert({
    organization_id: orgId,
    lead_id: leadId,
    type: "whatsapp_linked",
    title: "💬 Conversa de WhatsApp vinculada ao lead",
  });
  return { ok: true };
}

export async function createLeadForConversation(
  orgId: string,
  userId: string,
  conversationId: string,
  name: string,
  company: string | null,
) {
  const { data: conversation } = await supabaseAdmin
    .from("whatsapp_conversations")
    .select("id, contact_id, whatsapp_contacts(phone_normalized)")
    .eq("organization_id", orgId)
    .eq("id", conversationId)
    .maybeSingle();
  if (!conversation) throw new Error("Conversa não encontrada");
  const phone = (conversation as any).whatsapp_contacts?.phone_normalized as string;

  const { data: pipeline } = await supabaseAdmin
    .from("pipelines")
    .select("id")
    .eq("organization_id", orgId)
    .eq("is_default", true)
    .maybeSingle();
  const { data: stage } = await supabaseAdmin
    .from("pipeline_stages")
    .select("id")
    .eq("organization_id", orgId)
    .eq("key", "entrada")
    .maybeSingle();

  const { data: lead, error } = await supabaseAdmin
    .from("leads")
    .insert({
      organization_id: orgId,
      pipeline_id: pipeline?.id ?? null,
      stage_id: stage?.id ?? null,
      owner_id: userId,
      name,
      company,
      whatsapp: `+${phone}`,
      phone_normalized: phone,
      source: "WhatsApp",
      next_action: "📲 Entrar em contato pelo WhatsApp",
      next_action_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  await linkLead(orgId, conversationId, lead.id);
  return lead;
}

export async function startForLead(orgId: string, userId: string, leadId: string) {
  const { data: lead } = await supabaseAdmin
    .from("leads")
    .select("id, name, whatsapp, phone_normalized")
    .eq("organization_id", orgId)
    .eq("id", leadId)
    .maybeSingle();
  if (!lead) throw new Error("Lead não encontrado");
  const phone = lead.phone_normalized ?? normalizePhone(lead.whatsapp);
  if (!phone) throw new Error("Este lead não possui um número de WhatsApp válido");
  if (!lead.phone_normalized) await supabaseAdmin.from("leads").update({ phone_normalized: phone }).eq("id", leadId);

  const { conversation } = await ensureConversation(orgId, phone, {
    name: lead.name,
    leadId: lead.id,
    assignedTo: userId,
  });
  return { conversationId: conversation.id };
}

export async function sendMessageFlow(
  orgId: string,
  userId: string,
  input: {
    conversationId: string;
    text?: string | undefined;
    media?: { kind: "image" | "video" | "audio" | "document"; fileName: string; mimeType: string; base64: string } | undefined;
  },
) {
  let media:
    | { kind: "image" | "video" | "audio" | "document"; url: string; fileName: string; mimeType: string; fileSize: number }
    | undefined;
  let storagePath: string | null = null;

  if (input.media) {
    const uploaded = await uploadMedia(orgId, input.media.fileName, input.media.base64, input.media.mimeType);
    storagePath = uploaded.path;
    media = {
      kind: input.media.kind,
      url: uploaded.url,
      fileName: input.media.fileName,
      mimeType: input.media.mimeType,
      fileSize: uploaded.size,
    };
  }

  const message = await sendConversationMessage(orgId, userId, input.conversationId, {
    ...(input.text ? { text: input.text } : {}),
    ...(media ? { media } : {}),
  });

  if (storagePath && message) {
    await supabaseAdmin.from("whatsapp_messages").update({ media_url: storagePath }).eq("id", message.id);
  }
  return { ok: true };
}

export async function metrics(orgId: string, days: number) {
  const from = new Date(Date.now() - days * 86400000).toISOString();
  const [{ data: conversations }, { data: messages }] = await Promise.all([
    supabaseAdmin
      .from("whatsapp_conversations")
      .select("id, status, first_contact_at, last_inbound_at, created_at, lead_id")
      .eq("organization_id", orgId)
      .gte("created_at", from),
    supabaseAdmin
      .from("whatsapp_messages")
      .select("id, direction, sent_at")
      .eq("organization_id", orgId)
      .gte("sent_at", from),
  ]);

  const convs = conversations ?? [];
  const firstContacts = convs.filter((c) => c.first_contact_at).length;
  const replied = convs.filter((c) => c.first_contact_at && c.last_inbound_at).length;
  return {
    conversations: convs.length,
    firstContacts,
    active: convs.filter((c) => c.status === "conversando").length,
    waiting: convs.filter((c) => c.status === "aguardando_resposta" || c.status === "primeiro_contato").length,
    noReply: convs.filter((c) => c.status === "sem_resposta").length,
    sent: (messages ?? []).filter((m) => m.direction === "outgoing").length,
    received: (messages ?? []).filter((m) => m.direction === "incoming").length,
    leadsContacted: new Set(convs.filter((c) => c.first_contact_at && c.lead_id).map((c) => c.lead_id)).size,
    replyRate: firstContacts ? Math.round((replied / firstContacts) * 100) : 0,
  };
}

/* ---------------- Webhook ---------------- */

export async function handleWebhook(connectionId: string, payload: unknown, providedSecret: string | null) {
  const { data: connection } = await supabaseAdmin
    .from("whatsapp_connections")
    .select("id, organization_id, provider")
    .eq("id", connectionId)
    .maybeSingle();
  if (!connection) return { ok: false, reason: "unauthorized" };

  const creds = await getCredentials(connection.id);
  if (!creds) return { ok: false, reason: "unauthorized" };

  // Mesma resposta para conexão inexistente e segredo errado: não revela quais IDs existem.
  const expected = await webhookSecret(creds, connection.id);
  if (!providedSecret || !safeEqual(providedSecret, expected)) {
    return { ok: false, reason: "unauthorized" };
  }
  const provider = providerFor(connection.provider, creds);
  const parsed = provider.parseWebhook(payload);
  const orgId = connection.organization_id;

  // O log bruto acontece só depois da checagem de idempotência (ver abaixo),
  // para que reentregas do provedor não gerem eventos duplicados.
  const logRaw = () =>
    logEvent(orgId, connection.id, "webhook_raw", {
      status: parsed.message?.content || parsed.message?.mediaUrl ? "ok" : "warn",
      message: "Payload recebido",
      payload,
    });



  if (parsed.kind === "connected" || parsed.kind === "disconnected") {
    await supabaseAdmin
      .from("whatsapp_connections")
      .update({
        status: parsed.kind === "connected" ? "connected" : "disconnected",
        connected_at: parsed.kind === "connected" ? new Date().toISOString() : null,
        last_seen: new Date().toISOString(),
      })
      .eq("id", connection.id);
    await logEvent(orgId, connection.id, parsed.kind, {});
    return { ok: true };
  }

  if (parsed.status) {
    await supabaseAdmin
      .from("whatsapp_messages")
      .update({ status: parsed.status.status })
      .eq("organization_id", orgId)
      .eq("provider_message_id", parsed.status.providerMessageId);
    return { ok: true };
  }

  const msg = parsed.message;
  if (!msg) return { ok: true };

  // idempotência
  const { data: existing } = await supabaseAdmin
    .from("whatsapp_messages")
    .select("id")
    .eq("organization_id", orgId)
    .eq("provider_message_id", msg.providerMessageId)
    .maybeSingle();
  if (existing) return { ok: true, duplicated: true };

  await logRaw();


  const { conversation, contact } = await ensureConversation(orgId, msg.phone, {
    name: msg.fromMe ? null : (msg.senderName ?? null),
    connectionId: connection.id,
    fromProvider: true,
  });

  // Mídia sem URL pública (WAME): baixa do provedor e guarda no storage privado.
  let mediaPath: string | null = msg.mediaUrl ?? null;
  let fileSize: number | null = null;
  if (!mediaPath && msg.mediaId && provider.downloadMedia) {
    try {
      const file = await provider.downloadMedia(msg.mediaId);
      if (file) {
        const ext = (file.mimeType.split("/")[1] ?? "bin").split(";")[0];
        const uploaded = await uploadMedia(orgId, msg.fileName ?? `${msg.type}-${Date.now()}.${ext}`, file.base64, file.mimeType);
        mediaPath = uploaded.path;
        fileSize = uploaded.size;
      }
    } catch (e) {
      await logEvent(orgId, connection.id, "media_download_failed", { status: "error", message: (e as Error).message });
    }
  }

  const { persistMessage } = await import("./connector.server");
  await persistMessage({
    orgId,
    conversationId: conversation.id,
    contactId: contact.id,
    leadId: conversation.lead_id,
    direction: msg.fromMe ? "outgoing" : "incoming",
    messageType: msg.type,
    content: msg.content,
    mediaUrl: mediaPath,
    fileName: msg.fileName ?? null,
    mimeType: msg.mimeType ?? null,
    fileSize,
    providerMessageId: msg.providerMessageId,
    status: msg.fromMe ? "sent" : "delivered",
    senderName: msg.senderName ?? null,
    sentAt: msg.timestamp,
  });

  await supabaseAdmin
    .from("whatsapp_connections")
    .update({ last_sync_at: new Date().toISOString(), last_seen: new Date().toISOString() })
    .eq("id", connection.id);

  return { ok: true };
}

/** Marca o chat como lido também no provedor (quando suportado). */
export async function markReadOnProvider(orgId: string, conversationId: string) {
  try {
    const { data: conversation } = await supabaseAdmin
      .from("whatsapp_conversations")
      .select("whatsapp_contacts(phone_normalized)")
      .eq("organization_id", orgId)
      .eq("id", conversationId)
      .maybeSingle();
    const phone = (conversation as any)?.whatsapp_contacts?.phone_normalized as string | undefined;
    if (!phone) return;
    const { provider } = await providerForOrg(orgId);
    if (provider.markRead) await provider.markRead(phone);
  } catch {
    /* leitura no provedor é best-effort */
  }
}

/* ---------------- Sincronização de histórico ---------------- */

export async function syncMessages(orgId: string, chatLimit = 30, messagesPerChat = 50) {
  const { connection, provider } = await providerForOrg(orgId);
  if (!provider.listChats || !provider.fetchHistory) throw new Error("Este provedor não suporta sincronização de histórico");

  let chats: Array<{ phone: string; name: string | null; isGroup: boolean }> = [];
  try {
    chats = await provider.listChats(1, chatLimit);
  } catch (e) {
    await logEvent(orgId, connection.id, "sync_failed", { status: "error", message: (e as Error).message });
    throw new Error(`Não foi possível listar as conversas: ${(e as Error).message}`);
  }

  let imported = 0;
  let conversations = 0;

  for (const chat of chats.filter((c) => !c.isGroup)) {
    const phone = providerPhone(chat.phone);
    if (!phone) continue;

    let history: Awaited<ReturnType<NonNullable<typeof provider.fetchHistory>>> = [];
    try {
      history = await provider.fetchHistory(chat.phone, messagesPerChat);
    } catch {
      continue;
    }
    if (!history.length) continue;

    const { conversation, contact } = await ensureConversation(orgId, phone, {
      name: chat.name,
      connectionId: connection.id,
      fromProvider: true,
    });
    conversations += 1;

    const ids = history.map((m) => m.providerMessageId);
    const { data: existing } = await supabaseAdmin
      .from("whatsapp_messages")
      .select("provider_message_id")
      .eq("organization_id", orgId)
      .in("provider_message_id", ids);
    const known = new Set((existing ?? []).map((m) => m.provider_message_id));

    const { persistMessage } = await import("./connector.server");
    for (const msg of history.sort((a, b) => a.timestamp.localeCompare(b.timestamp))) {
      if (known.has(msg.providerMessageId)) continue;
      await persistMessage({
        orgId,
        conversationId: conversation.id,
        contactId: contact.id,
        leadId: conversation.lead_id,
        direction: msg.fromMe ? "outgoing" : "incoming",
        messageType: msg.type,
        content: msg.content,
        mediaUrl: msg.mediaUrl ?? null,
        fileName: msg.fileName ?? null,
        mimeType: msg.mimeType ?? null,
        providerMessageId: msg.providerMessageId,
        status: msg.fromMe ? "sent" : "delivered",
        senderName: msg.fromMe ? null : (msg.senderName ?? null),
        sentAt: msg.timestamp,
      });
      imported += 1;
    }

    // histórico importado não deve inflar o contador de não lidas
    await supabaseAdmin.from("whatsapp_conversations").update({ unread_count: 0 }).eq("id", conversation.id);
  }

  await supabaseAdmin
    .from("whatsapp_connections")
    .update({ last_sync_at: new Date().toISOString(), last_seen: new Date().toISOString() })
    .eq("id", connection.id);
  await logEvent(orgId, connection.id, "sync_completed", { message: `${imported} mensagens em ${conversations} conversas` });

  return { imported, conversations };
}

/* ---------------- Exclusão de conversa ---------------- */

export async function deleteConversation(orgId: string, conversationId: string) {
  const { data: conversation } = await supabaseAdmin
    .from("whatsapp_conversations")
    .select("id")
    .eq("organization_id", orgId)
    .eq("id", conversationId)
    .maybeSingle();
  // Exclusão idempotente: se a conversa já não existe (duplo clique, lista
  // desatualizada), consideramos concluído em vez de lançar erro.
  if (!conversation) return { ok: true, alreadyDeleted: true };

  await supabaseAdmin.from("whatsapp_messages").delete().eq("conversation_id", conversationId).eq("organization_id", orgId);
  await supabaseAdmin.from("whatsapp_events").delete().eq("conversation_id", conversationId).eq("organization_id", orgId);
  await supabaseAdmin.from("whatsapp_conversations").delete().eq("id", conversationId).eq("organization_id", orgId);
  return { ok: true, alreadyDeleted: false };
}
