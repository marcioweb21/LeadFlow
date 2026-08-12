import type {
  OutgoingMedia,
  ProviderConnectionStatus,
  ProviderIncomingMessage,
  ProviderSendResult,
  ProviderStatusUpdate,
  WhatsAppProvider,
} from "./provider";
import { providerPhone } from "./phone";

export type ZapiCredentials = { instanceId: string; token: string; clientToken?: string | null | undefined };

/** Busca recursiva por qualquer texto legível dentro do payload (fallback). */
const TEXT_KEYS = new Set([
  "message",
  "text",
  "caption",
  "body",
  "conversation",
  "title",
  "description",
  "selectedDisplayText",
  "buttonText",
  "selectedRowId",
  "displayText",
]);

function deepFindText(node: unknown, depth = 0): string | null {
  if (depth > 5 || node == null) return null;
  if (typeof node === "string") return node.trim() || null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = deepFindText(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof node !== "object") return null;
  const obj = node as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!TEXT_KEYS.has(key)) continue;
    const found = deepFindText(obj[key], depth + 1);
    if (found) return found;
  }
  for (const key of Object.keys(obj)) {
    if (TEXT_KEYS.has(key)) continue;
    const value = obj[key];
    if (value && typeof value === "object") {
      const found = deepFindText(value, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

/** Converte um item de mensagem da Z-API (webhook ou histórico) no formato do CRM. */
export function parseZapiMessage(payload: any): ProviderIncomingMessage | null {
  const phone =
    providerPhone(payload?.phone) ??
    providerPhone(payload?.participantPhone) ??
    providerPhone(payload?.senderPhone) ??
    providerPhone(payload?.connectedPhone && payload?.fromMe ? payload?.chatPhone : null);
  if (!phone) return null;

  const t: string | null =
    (typeof payload?.text === "string" ? payload.text : payload?.text?.message) ??
    payload?.message?.text ??
    payload?.body ??
    payload?.caption ??
    payload?.buttonsResponseMessage?.message ??
    payload?.buttonsResponseMessage?.buttonText ??
    payload?.listResponseMessage?.message ??
    payload?.listResponseMessage?.title ??
    payload?.templateButtonReplyMessage?.selectedId ??
    payload?.hydratedTemplate?.message ??
    payload?.extendedTextMessage?.text ??
    payload?.conversation ??
    payload?.reaction?.value ??
    null;

  let messageType: ProviderIncomingMessage["type"] = "text";
  let content: string | null = typeof t === "string" ? t : null;
  let mediaUrl: string | null = null;
  let fileName: string | null = null;
  let mimeType: string | null = null;

  if (payload?.image) {
    messageType = "image";
    mediaUrl = payload.image.imageUrl ?? payload.image.url ?? null;
    mimeType = payload.image.mimeType ?? null;
    content = payload.image.caption ?? content;
  } else if (payload?.sticker) {
    messageType = "image";
    mediaUrl = payload.sticker.stickerUrl ?? payload.sticker.url ?? null;
    mimeType = payload.sticker.mimeType ?? "image/webp";
  } else if (payload?.video) {
    messageType = "video";
    mediaUrl = payload.video.videoUrl ?? payload.video.url ?? null;
    mimeType = payload.video.mimeType ?? null;
    content = payload.video.caption ?? content;
  } else if (payload?.audio) {
    messageType = "audio";
    mediaUrl = payload.audio.audioUrl ?? payload.audio.url ?? null;
    mimeType = payload.audio.mimeType ?? null;
  } else if (payload?.ptt) {
    messageType = "audio";
    mediaUrl = payload.ptt.audioUrl ?? payload.ptt.url ?? null;
    mimeType = payload.ptt.mimeType ?? null;
  } else if (payload?.document) {
    messageType = "document";
    mediaUrl = payload.document.documentUrl ?? payload.document.url ?? null;
    fileName = payload.document.fileName ?? payload.document.title ?? "arquivo";
    mimeType = payload.document.mimeType ?? null;
    content = payload.document.caption ?? content;
  } else if (payload?.location) {
    messageType = "location";
    content = `Localização: ${payload.location.latitude}, ${payload.location.longitude}`;
  } else if (payload?.contact) {
    messageType = "contact";
    content = `Contato: ${payload.contact.displayName ?? payload.contact.name ?? ""} ${payload.contact.phones?.[0] ?? ""}`.trim();
  } else if (!content) {
    content = deepFindText(payload);
    if (!content) messageType = "other";
  }

  const providerMessageId = payload?.messageId ?? payload?.id ?? `${phone}-${payload?.momment ?? Date.now()}`;
  return {
    providerMessageId,
    providerEventId: providerMessageId,
    phone,
    senderName: payload?.senderName ?? payload?.chatName ?? null,
    fromMe: Boolean(payload?.fromMe),
    type: messageType,
    content,
    mediaUrl,
    fileName,
    mimeType,
    timestamp: payload?.momment ? new Date(Number(payload.momment)).toISOString() : new Date().toISOString(),
  };
}


export class ZapiProvider implements WhatsAppProvider {
  readonly name = "z-api";
  private base: string;
  private clientToken?: string | null;

  constructor(creds: ZapiCredentials) {
    this.base = `https://api.z-api.io/instances/${creds.instanceId}/token/${creds.token}`;
    this.clientToken = creds.clientToken ?? null;
  }

  private async call(path: string, init?: RequestInit) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.clientToken) headers["Client-Token"] = this.clientToken;
    const res = await fetch(`${this.base}${path}`, { ...init, headers: { ...headers, ...(init?.headers ?? {}) } });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    if (!res.ok) {
      throw new Error(json?.message || json?.error || `Z-API ${res.status}: ${text.slice(0, 200)}`);
    }
    return json;
  }

  async getQRCode() {
    const status = await this.getConnectionStatus();
    if (status.connected) return { image: null, connected: true };
    try {
      const data = await this.call("/qr-code/image");
      const value: string | null = data?.value ?? null;
      const image = value ? (value.startsWith("data:") ? value : `data:image/png;base64,${value}`) : null;
      return { image, connected: false };
    } catch {
      return { image: null, connected: false };
    }
  }

  async getConnectionStatus(): Promise<ProviderConnectionStatus> {
    const data = await this.call("/status");
    const connected = Boolean(data?.connected);
    let phoneNumber: string | null = null;
    let displayName: string | null = null;
    let device: string | null = null;
    if (connected) {
      try {
        const device_ = await this.call("/device");
        phoneNumber = device_?.phone ?? null;
        displayName = device_?.name ?? null;
        device = [device_?.device_manufacturer, device_?.device_model].filter(Boolean).join(" ") || null;
      } catch {
        /* device é opcional */
      }
    }
    return {
      connected,
      status: connected ? "connected" : data?.smartphoneConnected === false ? "reconnecting" : "disconnected",
      session: data?.session ?? null,
      phoneNumber,
      displayName,
      device,
    };
  }

  async reconnect() {
    await this.call("/restart-instance", { method: "GET" }).catch(() => this.call("/restart", { method: "GET" }));
  }

  async disconnect() {
    await this.call("/disconnect", { method: "GET" });
  }

  async sendMessage(phone: string, text: string): Promise<ProviderSendResult> {
    const data = await this.call("/send-text", {
      method: "POST",
      body: JSON.stringify({ phone, message: text }),
    });
    return { providerMessageId: data?.messageId ?? data?.id ?? null };
  }

  async sendMedia(phone: string, media: OutgoingMedia): Promise<ProviderSendResult> {
    let path = "/send-document/file";
    let body: Record<string, unknown> = {};
    if (media.kind === "image") {
      path = "/send-image";
      body = { phone, image: media.url, caption: media.caption ?? "" };
    } else if (media.kind === "video") {
      path = "/send-video";
      body = { phone, video: media.url, caption: media.caption ?? "" };
    } else if (media.kind === "audio") {
      path = "/send-audio";
      body = { phone, audio: media.url };
    } else {
      const ext = (media.fileName?.split(".").pop() || "pdf").toLowerCase();
      path = `/send-document/${ext}`;
      body = { phone, document: media.url, fileName: media.fileName ?? `arquivo.${ext}` };
    }
    const data = await this.call(path, { method: "POST", body: JSON.stringify(body) });
    return { providerMessageId: data?.messageId ?? data?.id ?? null };
  }

  async registerWebhooks(baseUrl: string) {
    const targets: Array<[string, string]> = [
      ["/update-webhook-received", baseUrl],
      ["/update-webhook-delivery", baseUrl],
      ["/update-webhook-message-status", baseUrl],
      ["/update-webhook-connected", baseUrl],
      ["/update-webhook-disconnected", baseUrl],
    ];
    for (const [path, value] of targets) {
      await this.call(path, { method: "PUT", body: JSON.stringify({ value }) }).catch(() => null);
    }
  }

  async listChats(page = 1, pageSize = 50): Promise<Array<{ phone: string; name: string | null; isGroup: boolean; lastMessageTime: string | null }>> {
    const data = await this.call(`/chats?page=${page}&pageSize=${pageSize}`);
    const rows: any[] = Array.isArray(data) ? data : (data?.chats ?? []);
    return rows
      .map((c) => ({
        phone: String(c?.phone ?? ""),
        name: c?.name ?? null,
        isGroup: Boolean(c?.isGroup),
        lastMessageTime: c?.lastMessageTime ? new Date(Number(c.lastMessageTime)).toISOString() : null,
      }))
      .filter((c) => c.phone);
  }

  async fetchHistory(phone: string, amount = 50): Promise<ProviderIncomingMessage[]> {
    const data = await this.call(`/chat-messages/${phone}?amount=${amount}`);
    const rows: any[] = Array.isArray(data) ? data : (data?.messages ?? []);
    return rows
      .map((raw) => parseZapiMessage({ ...raw, phone: raw?.phone ?? phone }))
      .filter((m): m is ProviderIncomingMessage => Boolean(m));
  }

  parseWebhook(payload: any): { message?: ProviderIncomingMessage; status?: ProviderStatusUpdate; kind: string } {
    const type: string = payload?.type ?? "";

    // Status de mensagem / entrega — NUNCA vira mensagem no inbox
    if (type === "MessageStatusCallback" || type === "DeliveryCallback" || (!type && payload?.status)) {
      const map: Record<string, ProviderStatusUpdate["status"]> = {
        SENT: "sent",
        RECEIVED: "delivered",
        DELIVERY_ACK: "delivered",
        READ: "read",
        READ_SELF: "read",
        READ_BY_ME: "read",
        PLAYED: "read",
        ERROR: "failed",
      };
      const providerMessageId = payload?.ids?.[0] ?? payload?.messageId ?? payload?.id;
      const mapped = payload?.error ? "failed" : map[String(payload?.status).toUpperCase()];
      if (providerMessageId && mapped) {
        return { kind: "status", status: { providerMessageId, status: mapped } };
      }
      return { kind: "ignored" };
    }

    if (type === "ReceivedCallback" || (!type && payload?.messageId && payload?.phone)) {
      const message = parseZapiMessage(payload);
      if (!message) return { kind: "ignored" };
      return { kind: "message", message };
    }


    if (type === "ConnectedCallback") return { kind: "connected" };
    if (type === "DisconnectedCallback") return { kind: "disconnected" };
    return { kind: "ignored" };
  }
}
