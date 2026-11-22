/**
 * Camada de abstração multi-gateway do Lead Flow.
 *
 * O Lead Flow é a fonte de verdade das regras de acesso; o gateway apenas
 * informa o que aconteceu com a cobrança. Cada gateway implementa
 * `PaymentProviderAdapter`; o restante do sistema (billing engine, painel,
 * webhooks) nunca conhece detalhes de um provedor específico.
 *
 * Para adicionar um gateway novo no futuro basta:
 *   1. criar uma classe que implemente `PaymentProviderAdapter`;
 *   2. registrá-la em `ADAPTERS`;
 *   3. cadastrar o provedor na tabela `payment_providers` (ou pelo painel).
 * Nenhuma outra parte do sistema precisa mudar.
 */

export type BillingInterval = "month" | "quarter" | "year";
export type ProviderEnvironment = "sandbox" | "production";

export type ProviderCredentials = {
  apiKey: string | null;
  webhookToken: string | null;
  extra: Record<string, unknown>;
  environment: ProviderEnvironment;
};

export type ProviderCustomer = { id: string; name: string; email?: string; document?: string };
export type ProviderSubscription = {
  id: string;
  customerId: string;
  status: string;
  amount: number;
  interval: BillingInterval;
  nextDueDate?: string;
};
export type ProviderPayment = {
  id: string;
  subscriptionId?: string;
  amount: number;
  status: string;
  dueDate?: string;
  paidAt?: string;
  method?: string;
};

/** Eventos internos padronizados — o único vocabulário que o Billing Engine entende. */
export const INTERNAL_EVENTS = [
  "payment.created",
  "payment.pending",
  "payment.confirmed",
  "payment.received",
  "payment.failed",
  "payment.overdue",
  "payment.refunded",
  "payment.canceled",
  "subscription.created",
  "subscription.updated",
  "subscription.activated",
  "subscription.past_due",
  "subscription.canceled",
  "subscription.expired",
] as const;
export type InternalEventType = (typeof INTERNAL_EVENTS)[number];

export type NormalizedEvent = {
  eventId: string;
  providerEventType: string;
  type: InternalEventType | null;
  providerPaymentId?: string | null;
  providerSubscriptionId?: string | null;
  providerCustomerId?: string | null;
  amount?: number | null;
  paidAt?: string | null;
  dueDate?: string | null;
  method?: string | null;
  payload: Record<string, unknown>;
};

export type ConnectionTest = { ok: boolean; message: string; maskedIdentifier?: string | null };

export interface PaymentProviderAdapter {
  readonly slug: string;
  readonly label: string;
  /** Rótulos dos campos de credencial exibidos no painel. */
  readonly credentialLabels: { apiKey: string; webhookToken: string };
  isConfigured(credentials: ProviderCredentials | null): boolean;
  testConnection(credentials: ProviderCredentials): Promise<ConnectionTest>;

  createCustomer(input: { name: string; email?: string; document?: string }, c: ProviderCredentials): Promise<ProviderCustomer>;
  getCustomer(id: string, c: ProviderCredentials): Promise<ProviderCustomer>;
  updateCustomer(id: string, input: Partial<ProviderCustomer>, c: ProviderCredentials): Promise<ProviderCustomer>;

  createSubscription(
    input: { customerId: string; amount: number; interval: BillingInterval; description?: string },
    c: ProviderCredentials,
  ): Promise<ProviderSubscription>;
  getSubscription(id: string, c: ProviderCredentials): Promise<ProviderSubscription>;
  updateSubscription(id: string, input: { amount?: number }, c: ProviderCredentials): Promise<ProviderSubscription>;
  cancelSubscription(id: string, c: ProviderCredentials): Promise<void>;

  createPayment(input: { customerId: string; amount: number; dueDate: string }, c: ProviderCredentials): Promise<ProviderPayment>;
  getPayment(id: string, c: ProviderCredentials): Promise<ProviderPayment>;
  refundPayment(id: string, c: ProviderCredentials): Promise<void>;
  createCheckout(input: { customerId: string; amount: number; returnUrl: string }, c: ProviderCredentials): Promise<{ url: string }>;

  /** Valida a autenticidade e normaliza o evento recebido do gateway. */
  handleWebhook(input: { body: string; headers: Headers }, c: ProviderCredentials): Promise<NormalizedEvent>;
}

const notImplemented = (slug: string): never => {
  throw new Error(`Operação ainda não disponível para o provedor "${slug}".`);
};

/** Base com todos os métodos ainda não implementados — cada gateway sobrescreve o que suporta. */
abstract class BaseAdapter implements PaymentProviderAdapter {
  abstract readonly slug: string;
  abstract readonly label: string;
  readonly credentialLabels = { apiKey: "API Key", webhookToken: "Webhook Token" };

  isConfigured(credentials: ProviderCredentials | null) {
    return Boolean(credentials?.apiKey);
  }
  async testConnection(_c: ProviderCredentials): Promise<ConnectionTest> {
    return { ok: false, message: `Teste de conexão ainda não disponível para ${this.label}.` };
  }
  createCustomer = async (..._a: any[]): Promise<ProviderCustomer> => notImplemented(this.slug);
  getCustomer = async (..._a: any[]): Promise<ProviderCustomer> => notImplemented(this.slug);
  updateCustomer = async (..._a: any[]): Promise<ProviderCustomer> => notImplemented(this.slug);
  createSubscription = async (..._a: any[]): Promise<ProviderSubscription> => notImplemented(this.slug);
  getSubscription = async (..._a: any[]): Promise<ProviderSubscription> => notImplemented(this.slug);
  updateSubscription = async (..._a: any[]): Promise<ProviderSubscription> => notImplemented(this.slug);
  cancelSubscription = async (..._a: any[]): Promise<void> => notImplemented(this.slug);
  createPayment = async (..._a: any[]): Promise<ProviderPayment> => notImplemented(this.slug);
  getPayment = async (..._a: any[]): Promise<ProviderPayment> => notImplemented(this.slug);
  refundPayment = async (..._a: any[]): Promise<void> => notImplemented(this.slug);
  createCheckout = async (..._a: any[]): Promise<{ url: string }> => notImplemented(this.slug);
  handleWebhook = async (..._a: any[]): Promise<NormalizedEvent> => notImplemented(this.slug);
}

/* ---------------------------------- Asaas --------------------------------- */

const ASAAS_EVENT_MAP: Record<string, InternalEventType> = {
  PAYMENT_CREATED: "payment.created",
  PAYMENT_AWAITING_RISK_ANALYSIS: "payment.pending",
  PAYMENT_APPROVED_BY_RISK_ANALYSIS: "payment.pending",
  PAYMENT_UPDATED: "payment.pending",
  PAYMENT_CONFIRMED: "payment.confirmed",
  PAYMENT_RECEIVED: "payment.received",
  PAYMENT_RECEIVED_IN_CASH: "payment.received",
  PAYMENT_OVERDUE: "payment.overdue",
  PAYMENT_DELETED: "payment.canceled",
  PAYMENT_RESTORED: "payment.pending",
  PAYMENT_REFUNDED: "payment.refunded",
  PAYMENT_CHARGEBACK_REQUESTED: "payment.failed",
  PAYMENT_REPROVED_BY_RISK_ANALYSIS: "payment.failed",
  SUBSCRIPTION_CREATED: "subscription.created",
  SUBSCRIPTION_UPDATED: "subscription.updated",
  SUBSCRIPTION_DELETED: "subscription.canceled",
};

const ASAAS_BASE: Record<ProviderEnvironment, string> = {
  sandbox: "https://api-sandbox.asaas.com/v3",
  production: "https://api.asaas.com/v3",
};

export class AsaasProvider extends BaseAdapter {
  readonly slug = "asaas";
  readonly label = "Asaas";

  private async call(path: string, c: ProviderCredentials, init?: RequestInit) {
    const response = await fetch(`${ASAAS_BASE[c.environment]}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        access_token: c.apiKey ?? "",
        ...(init?.headers ?? {}),
      },
    });
    const text = await response.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!response.ok) {
      const detail = json?.errors?.[0]?.description as string | undefined;
      throw new Error(detail ?? `Asaas respondeu ${response.status}.`);
    }
    return json;
  }

  override async testConnection(c: ProviderCredentials): Promise<ConnectionTest> {
    if (!c.apiKey) return { ok: false, message: "Informe a API Key antes de testar a conexão." };
    try {
      const data = await this.call("/myAccount/commercialInfo", c);
      const name = (data?.name ?? data?.companyName ?? "conta Asaas") as string;
      return { ok: true, message: `Conectado a ${name} (${c.environment === "sandbox" ? "sandbox" : "produção"}).` };
    } catch (error) {
      // A mensagem nunca inclui a credencial — apenas o retorno do gateway.
      return { ok: false, message: (error as Error).message || "Não foi possível conectar." };
    }
  }

  override createCustomer = async (
    input: { name: string; email?: string; document?: string },
    c: ProviderCredentials,
  ): Promise<ProviderCustomer> => {
    const data = await this.call("/customers", c, {
      method: "POST",
      body: JSON.stringify({ name: input.name, email: input.email, cpfCnpj: input.document }),
    });
    return { id: data.id, name: data.name, email: data.email, document: data.cpfCnpj };
  };

  override getCustomer = async (id: string, c: ProviderCredentials): Promise<ProviderCustomer> => {
    const data = await this.call(`/customers/${id}`, c);
    return { id: data.id, name: data.name, email: data.email, document: data.cpfCnpj };
  };

  override handleWebhook = async (
    input: { body: string; headers: Headers },
    c: ProviderCredentials,
  ): Promise<NormalizedEvent> => {
    const token = input.headers.get("asaas-access-token") ?? input.headers.get("x-webhook-token");
    // Falha fechada: sem token configurado, nenhum evento é aceito.
    if (!c.webhookToken || !token || token !== c.webhookToken) throw new Error("Token de webhook inválido.");

    const payload = JSON.parse(input.body) as Record<string, any>;
    const providerEventType = String(payload["event"] ?? "");
    const payment = payload["payment"] as Record<string, any> | undefined;
    const subscription = payload["subscription"] as Record<string, any> | undefined;

    return {
      eventId: String(payload["id"] ?? payment?.["id"] ?? subscription?.["id"] ?? crypto.randomUUID()),
      providerEventType,
      type: ASAAS_EVENT_MAP[providerEventType] ?? null,
      providerPaymentId: payment?.["id"] ?? null,
      providerSubscriptionId: payment?.["subscription"] ?? subscription?.["id"] ?? null,
      providerCustomerId: payment?.["customer"] ?? subscription?.["customer"] ?? null,
      amount: payment?.["value"] ?? subscription?.["value"] ?? null,
      paidAt: payment?.["paymentDate"] ?? payment?.["clientPaymentDate"] ?? null,
      dueDate: payment?.["dueDate"] ?? null,
      method: payment?.["billingType"] ?? null,
      payload,
    };
  };
}

/* ------------------------- Gateways ainda não ligados ---------------------- */

class StripeProvider extends BaseAdapter {
  readonly slug = "stripe";
  readonly label = "Stripe";
  override readonly credentialLabels = { apiKey: "Secret Key", webhookToken: "Webhook Secret" };
}

class PagarmeProvider extends BaseAdapter {
  readonly slug = "pagarme";
  readonly label = "Pagar.me";
  override readonly credentialLabels = { apiKey: "API Key", webhookToken: "Webhook Secret" };
}

class MercadoPagoProvider extends BaseAdapter {
  readonly slug = "mercadopago";
  readonly label = "Mercado Pago";
  override readonly credentialLabels = { apiKey: "Access Token", webhookToken: "Webhook Secret" };
}

const ADAPTERS: Record<string, () => PaymentProviderAdapter> = {
  asaas: () => new AsaasProvider(),
  stripe: () => new StripeProvider(),
  pagarme: () => new PagarmeProvider(),
  mercadopago: () => new MercadoPagoProvider(),
};

export function getPaymentAdapter(slug: string): PaymentProviderAdapter {
  const factory = ADAPTERS[slug];
  if (!factory) throw new Error(`Provedor de pagamento desconhecido: ${slug}`);
  return factory();
}

export function hasAdapter(slug: string) {
  return Boolean(ADAPTERS[slug]);
}

/** Compatibilidade com o código anterior (etapa 1). */
export const getPaymentProvider = getPaymentAdapter;
