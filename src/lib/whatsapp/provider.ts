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
  fileName?: string | null;
  mimeType?: string | null;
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
  sendMessage(phone: string, text: string): Promise<ProviderSendResult>;
  sendMedia(phone: string, media: OutgoingMedia): Promise<ProviderSendResult>;
  registerWebhooks(baseUrl: string): Promise<void>;
  listChats?(page?: number, pageSize?: number): Promise<Array<{ phone: string; name: string | null; isGroup: boolean; lastMessageTime: string | null }>>;
  fetchHistory?(phone: string, amount?: number): Promise<ProviderIncomingMessage[]>;
  parseWebhook(payload: unknown): { message?: ProviderIncomingMessage; status?: ProviderStatusUpdate; kind: string };
}
