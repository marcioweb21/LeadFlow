/**
 * Contrato do WhatsAppConnector.
 * O CRM nunca fala com um provedor específico — apenas com esta interface.
 */
export type ProviderConnectionStatus = {
  connected: boolean;
  status: "connected" | "connecting" | "reconnecting" | "disconnected";
  session: string | null;
  phoneNumber?: string | null;
  displayName?: string | null;
  device?: string | null;
};

/** Credenciais genéricas persistidas apenas no backend (nunca expostas ao frontend). */
export type ProviderCredentials = {
  /** Z-API: instanceId · WAME: key da instância */
  instanceId: string;
  /** Z-API: token · WAME: mesma key (não utilizada) */
  token: string;
  clientToken?: string | null | undefined;
  /** WAME: base URL do servidor (ex.: https://us.api-wa.me) */
  baseUrl?: string | null | undefined;
};

export type OutgoingMedia = {
  kind: "image" | "video" | "audio" | "document";
  url: string;
  fileName?: string;
  mimeType?: string;
  caption?: string;
};

export type ProviderSendResult = { providerMessageId: string | null };

export type ProviderIncomingMessage = {
  providerMessageId: string;
  providerEventId: string;
  phone: string;
  senderName?: string | null;
  fromMe: boolean;
  type: "text" | "image" | "video" | "audio" | "document" | "location" | "contact" | "other";
  content: string | null;
  mediaUrl?: string | null;
  /** Identificador de mídia a ser baixada do provedor (quando não há URL pública). */
  mediaId?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  /** Id da mensagem citada, quando a mensagem for uma resposta. */
  replyTo?: string | null;
  timestamp: string;
};

export type ProviderStatusUpdate = {
  providerMessageId: string;
  status: "sent" | "delivered" | "read" | "failed";
};

export interface WhatsAppProvider {
  readonly name: string;
  getQRCode(): Promise<{ image: string | null; connected: boolean }>;
  getConnectionStatus(): Promise<ProviderConnectionStatus>;
  reconnect(): Promise<void>;
  disconnect(): Promise<void>;
  sendMessage(phone: string, text: string, replyTo?: string | null): Promise<ProviderSendResult>;
  sendMedia(phone: string, media: OutgoingMedia, replyTo?: string | null): Promise<ProviderSendResult>;
  registerWebhooks(baseUrl: string): Promise<void>;
  /** Marca o chat como lido no aparelho/provedor (opcional). */
  markRead?(phone: string): Promise<void>;
  /** Baixa a mídia de uma mensagem recebida em base64 (opcional). */
  downloadMedia?(providerMessageId: string): Promise<{ base64: string; mimeType: string } | null>;
  listChats?(page?: number, pageSize?: number): Promise<Array<{ phone: string; name: string | null; isGroup: boolean; lastMessageTime: string | null }>>;
  fetchHistory?(phone: string, amount?: number): Promise<ProviderIncomingMessage[]>;
  parseWebhook(payload: unknown): { message?: ProviderIncomingMessage; status?: ProviderStatusUpdate; kind: string };
}
