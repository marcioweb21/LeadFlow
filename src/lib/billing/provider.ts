/**
 * Camada de abstração do provedor de pagamento.
 *
 * O Lead Flow é a fonte de verdade das regras de acesso; o gateway apenas
 * informa o que aconteceu com a cobrança. Nesta etapa existe somente a
 * interface e um provedor "não conectado" — a implementação real do Asaas
 * entra na etapa 2, dentro de código servidor (nunca no frontend).
 */

export type BillingInterval = "month" | "quarter" | "year";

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
export type ProviderWebhookResult = {
  eventId: string;
  eventType: string;
  payload: Record<string, unknown>;
};

export interface PaymentProvider {
  readonly id: string;
  isConfigured(): boolean;
  createCustomer(input: { name: string; email?: string; document?: string }): Promise<ProviderCustomer>;
  createSubscription(input: {
    customerId: string;
    amount: number;
    interval: BillingInterval;
    description?: string;
  }): Promise<ProviderSubscription>;
  cancelSubscription(subscriptionId: string): Promise<void>;
  getSubscription(subscriptionId: string): Promise<ProviderSubscription>;
  createPayment(input: { customerId: string; amount: number; dueDate: string }): Promise<ProviderPayment>;
  getPayment(paymentId: string): Promise<ProviderPayment>;
  createCheckout(input: { customerId: string; amount: number; returnUrl: string }): Promise<{ url: string }>;
  handleWebhook(input: { body: string; signature?: string }): Promise<ProviderWebhookResult>;
}

const notImplemented = (): never => {
  throw new Error("Provedor de pagamento ainda não conectado.");
};

/** Stub do Asaas: mantém o contrato sem executar nenhuma chamada real. */
export class AsaasProvider implements PaymentProvider {
  readonly id = "asaas";

  isConfigured() {
    // As chaves entram como secrets do servidor (ASAAS_API_KEY / ASAAS_WEBHOOK_TOKEN).
    return Boolean(process.env["ASAAS_API_KEY"] && process.env["ASAAS_WEBHOOK_TOKEN"]);
  }

  createCustomer = async () => notImplemented();
  createSubscription = async () => notImplemented();
  cancelSubscription = async () => notImplemented();
  getSubscription = async () => notImplemented();
  createPayment = async () => notImplemented();
  getPayment = async () => notImplemented();
  createCheckout = async () => notImplemented();
  handleWebhook = async () => notImplemented();
}

const PROVIDERS: Record<string, () => PaymentProvider> = {
  asaas: () => new AsaasProvider(),
};

export function getPaymentProvider(id = "asaas"): PaymentProvider {
  const factory = PROVIDERS[id];
  if (!factory) throw new Error(`Provedor de pagamento desconhecido: ${id}`);
  return factory();
}
