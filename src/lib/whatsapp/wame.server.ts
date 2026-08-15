import type {
  OutgoingMedia,
  ProviderConnectionStatus,
  ProviderCredentials,
  ProviderIncomingMessage,
  ProviderSendResult,
  ProviderStatusUpdate,
  WhatsAppProvider,
} from "./provider";
import { providerPhone } from "./phone";

const DEFAULT_BASE = "https://us.api-wa.me";

function jidToPhone(jid?: string | null): string | null {
  if (!jid) return null;
  return providerPhone(String(jid).split("@")[0] ?? "");
}

function phoneToJid(phone: string): string {
  return `${String(phone).replace(/\D/g, "")}@s.whatsapp.net`;
}

/**
 * Converte uma mensagem no envelope Meta Cloud API (webhookFormat: "meta")
 * para o formato interno do CRM.
 */
export function parseWameMessage(raw: any, profileName?: string | null): ProviderIncomingMessage | null {
  const phone = providerPhone(raw?.from) ?? jidToPhone(raw?.key?.remoteJid);
  if (!phone) return null;

  const fromMe = Boolean(raw?.from_me ?? raw?.key?.fromMe);
  const providerMessageId = String(raw?.id ?? raw?.key?.id ?? `${phone}-${raw?.timestamp ?? Date.now()}`);

  let type: ProviderIncomingMessage["type"] = "text";
  let content: string | null = null;
  let mediaId: string | null = null;
  let fileName: string | null = null;
  let mimeType: string | null = null;

  switch (String(raw?.type ?? "text")) {
    case "text":
      content = raw?.text?.body ?? null;
      break;
    case "image":
    case "sticker":
      type = "image";
      content = raw?.image?.caption ?? null;
      mediaId = raw?.image?.id ?? raw?.sticker?.id ?? providerMessageId;
      mimeType = raw?.image?.mime_type ?? raw?.sticker?.mime_type ?? "image/jpeg";
      break;
    case "video":
      type = "video";
      content = raw?.video?.caption ?? null;
      mediaId = raw?.video?.id ?? providerMessageId;
      mimeType = raw?.video?.mime_type ?? "video/mp4";
      break;
    case "audio":
      type = "audio";
      mediaId = raw?.audio?.id ?? providerMessageId;
      mimeType = raw?.audio?.mime_type ?? "audio/ogg";
      break;
    case "document":
      type = "document";
      content = raw?.document?.caption ?? null;
      mediaId = raw?.document?.id ?? providerMessageId;
      fileName = raw?.document?.filename ?? raw?.document?.file_name ?? "arquivo";
      mimeType = raw?.document?.mime_type ?? "application/octet-stream";
      break;
    case "location":
      type = "location";
      content = `Localização: ${raw?.location?.latitude}, ${raw?.location?.longitude}`;
      break;
    case "contacts":
      type = "contact";
      content = `Contato: ${raw?.contacts?.[0]?.name?.formatted_name ?? ""}`.trim();
      break;
    case "reaction":
      content = raw?.reaction?.emoji ? `Reagiu com ${raw.reaction.emoji}` : null;
      break;
    case "interactive":
      content =
        raw?.interactive?.button_reply?.title ??
        raw?.interactive?.list_reply?.title ??
        raw?.interactive?.nfm_reply?.body ??
        null;
      break;
    case "button":
      content = raw?.button?.text ?? raw?.button?.payload ?? null;
      break;
    default:
      type = "other";
      content = raw?.text?.body ?? null;
  }

  return {
    providerMessageId,
    providerEventId: providerMessageId,
    phone,
    senderName: profileName ?? null,
    fromMe,
    type,
    content,
    mediaUrl: null,
    mediaId,
    fileName,
    mimeType,
    replyTo: raw?.context?.id ?? null,
    timestamp: raw?.timestamp ? new Date(Number(raw.timestamp) * 1000).toISOString() : new Date().toISOString(),
  };
}

export class WameProvider implements WhatsAppProvider {
  readonly name = "wame";
  private base: string;

  constructor(creds: ProviderCredentials) {
    const root = (creds.baseUrl || DEFAULT_BASE).replace(/\/+$/, "");
    this.base = `${root}/${creds.instanceId}`;
  }

  private async call(path: string, init?: RequestInit) {
    const res = await fetch(`${this.base}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    if (!res.ok || (json?.status && Number(json.status) >= 400)) {
      throw new Error(json?.message || json?.error || `WAME ${res.status}: ${text.slice(0, 200)}`);
    }
    return json;
  }

  async getQRCode() {
    const info = await this.call("/instance").catch(() => null);
    if (info?.instance?.phoneConnected || info?.instance?.connected) return { image: null, connected: true };
    const data = await this.call("/instance", { method: "POST" });
    if (data?.phoneConnected || data?.connected) return { image: null, connected: true };
    // A WAME devolve `qrcode` (data URI) e/ou `image` (URL pública do PNG).
    const raw: string | null = data?.qrcode ?? data?.qrCode ?? data?.image ?? data?.base64 ?? null;
    if (!raw) return { image: null, connected: false };
    const image = /^(data:|https?:)/i.test(raw) ? raw : `data:image/png;base64,${raw}`;
    return { image, connected: false };
  }

  async getConnectionStatus(): Promise<ProviderConnectionStatus> {
    const data = await this.call("/instance");
    const instance = data?.instance ?? {};
    const connected = Boolean(instance?.phoneConnected ?? instance?.connected);
    return {
      connected,
      status: connected ? "connected" : "disconnected",
      session: connected ? "open" : "closed",
      phoneNumber: jidToPhone(instance?.user?.id) ?? null,
      displayName: instance?.user?.name ?? null,
      device: instance?.businessProfile?.category ?? null,
    };
  }

  async reconnect() {
    await this.call("/instance/restart", { method: "POST" });
  }

  async disconnect() {
    await this.call("/instance", { method: "DELETE" });
  }

  private messageId(data: any): string | null {
    return data?.data?.key?.id ?? data?.key?.id ?? data?.id ?? null;
  }

  async sendMessage(phone: string, text: string, replyTo?: string | null): Promise<ProviderSendResult> {
    const path = replyTo ? `/message/${encodeURIComponent(replyTo)}/text` : "/message/text";
    const data = await this.call(path, {
      method: "POST",
      body: JSON.stringify({ to: String(phone).replace(/\D/g, ""), text }),
    });
    return { providerMessageId: this.messageId(data) };
  }

  async sendMedia(phone: string, media: OutgoingMedia, replyTo?: string | null): Promise<ProviderSendResult> {
    const to = String(phone).replace(/\D/g, "");
    const kindPath = media.kind === "document" ? "document" : media.kind;
    const path = replyTo ? `/message/${encodeURIComponent(replyTo)}/${kindPath}` : `/message/${kindPath}`;
    const body: Record<string, unknown> = { to, url: media.url };
    if (media.caption && media.kind !== "audio") body["caption"] = media.caption;
    if (media.kind === "document") {
      body["fileName"] = media.fileName ?? "arquivo";
      body["mimetype"] = media.mimeType ?? "application/octet-stream";
    }
    const data = await this.call(path, { method: "POST", body: JSON.stringify(body) });
    return { providerMessageId: this.messageId(data) };
  }

  async registerWebhooks(baseUrl: string) {
    await this.call("/instance", {
      method: "PUT",
      body: JSON.stringify({
        allowWebhook: true,
        allowNumber: "all",
        webhookFormat: "meta",
        webhookMessage: baseUrl,
        webhookGroup: baseUrl,
        webhookConnection: baseUrl,
        webhookQrCode: baseUrl,
        webhookMessageFromMe: baseUrl,
        webhookHistory: baseUrl,
      }),
    });
  }

  async markRead(phone: string) {
    const jid = phoneToJid(phone);
    await this.call(`/chat?id=${encodeURIComponent(jid)}&action=markRead&value=true`, { method: "PATCH" }).catch(() => null);
  }

  async downloadMedia(providerMessageId: string) {
    const data = await this.call(`/message/${encodeURIComponent(providerMessageId)}/media?format=json`).catch(() => null);
    const value: string | null = data?.data ?? null;
    if (!value) return null;
    const match = /^data:([^;]+);base64,(.*)$/.exec(value);
    if (match) return { mimeType: match[1]!, base64: match[2]! };
    return { mimeType: "application/octet-stream", base64: value };
  }

  async listChats(page = 1, pageSize = 50) {
    const data = await this.call(`/chat?page=${page}&limit=${pageSize}`);
    const rows: any[] = Array.isArray(data?.data) ? data.data : (data?.data?.chats ?? []);
    return rows
      .map((c) => ({
        phone: String(c?.id ?? "").split("@")[0] ?? "",
        name: c?.name ?? null,
        isGroup: String(c?.id ?? "").includes("@g.us"),
        lastMessageTime: c?.timestamp ? new Date(Number(c.timestamp) * 1000).toISOString() : null,
      }))
      .filter((c) => c.phone);
  }

  async fetchHistory(phone: string, amount = 50): Promise<ProviderIncomingMessage[]> {
    const jid = phoneToJid(phone);
    const data = await this.call(`/chat?id=${encodeURIComponent(jid)}&page=1&limit=${amount}`);
    const rows: any[] = Array.isArray(data?.data) ? data.data : [];
    return rows
      .map((raw): ProviderIncomingMessage | null => {
        // formato Baileys retornado pela listagem de mensagens do chat
        const message = raw?.message ?? {};
        const text =
          message?.conversation ??
          message?.extendedTextMessage?.text ??
          message?.imageMessage?.caption ??
          message?.videoMessage?.caption ??
          null;
        const kind = message?.imageMessage
          ? "image"
          : message?.videoMessage
            ? "video"
            : message?.audioMessage
              ? "audio"
              : message?.documentMessage
                ? "document"
                : "text";
        const id = String(raw?.key?.id ?? "");
        if (!id) return null;
        return {
          providerMessageId: id,
          providerEventId: id,
          phone: jidToPhone(raw?.key?.remoteJid) ?? providerPhone(phone)!,
          senderName: raw?.pushName ?? null,
          fromMe: Boolean(raw?.key?.fromMe),
          type: kind as ProviderIncomingMessage["type"],
          content: text,
          mediaUrl: null,
          mediaId: kind === "text" ? null : id,
          fileName: message?.documentMessage?.fileName ?? null,
          mimeType:
            message?.imageMessage?.mimetype ??
            message?.videoMessage?.mimetype ??
            message?.audioMessage?.mimetype ??
            message?.documentMessage?.mimetype ??
            null,
          replyTo: null,
          timestamp: raw?.messageTimestamp
            ? new Date(Number(raw.messageTimestamp) * 1000).toISOString()
            : new Date().toISOString(),
        };
      })
      .filter((m): m is ProviderIncomingMessage => Boolean(m));
  }

  parseWebhook(payload: any): { message?: ProviderIncomingMessage; status?: ProviderStatusUpdate; kind: string } {
    const change = payload?.entry?.[0]?.changes?.[0];
    if (!change) return { kind: "ignored" };
    const field = String(change?.field ?? "");
    const value = change?.value ?? {};

    if (field === "connection") {
      const status = String(value?.connection?.status ?? "");
      if (status === "open") return { kind: "connected" };
      if (status === "close") return { kind: "disconnected" };
      return { kind: "ignored" };
    }

    if (field === "qrcode") return { kind: "qrcode" };

    if (field === "messages") {
      const statuses: any[] = value?.statuses ?? [];
      if (statuses.length) {
        const map: Record<string, ProviderStatusUpdate["status"]> = {
          sent: "sent",
          delivered: "delivered",
          read: "read",
          played: "read",
          failed: "failed",
        };
        const first = statuses[0];
        const mapped = map[String(first?.status).toLowerCase()];
        if (first?.id && mapped) return { kind: "status", status: { providerMessageId: String(first.id), status: mapped } };
        return { kind: "ignored" };
      }

      const raw = value?.messages?.[0];
      if (!raw) return { kind: "ignored" };
      if (String(raw?.chat_type ?? "") === "group") return { kind: "ignored" };
      const profileName = value?.contacts?.[0]?.profile?.name ?? null;
      const message = parseWameMessage(raw, profileName);
      if (!message) return { kind: "ignored" };
      return { kind: "message", message };
    }

    return { kind: "ignored" };
  }
}
