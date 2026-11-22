/**
 * Catálogo de produtos da plataforma.
 *
 * Cada produto tem navegação, módulos e dados próprios; compartilham apenas a
 * autenticação e os componentes de base. Para adicionar um produto novo:
 * inclua-o aqui, crie suas rotas sob um prefixo próprio e devolva o acesso em
 * `listUserProducts` (src/lib/flowclean/flowclean.server.ts ou equivalente).
 */
export type ProductKey = "leadflow" | "flowclean";

export type UserProducts = {
  leadflow: boolean;
  flowclean: { role: "admin" | "manager" | "cleaner"; pendingActivation: boolean } | null;
};

export const PRODUCTS: {
  key: ProductKey;
  name: string;
  description: string;
  logo: string | null;
}[] = [
  {
    key: "leadflow",
    name: "LeadFlow",
    description: "CRM para gestão de leads, clientes, oportunidades e operações comerciais.",
    logo: "/leadflow-icon.png",
  },
  {
    key: "flowclean",
    name: "FlowClean",
    description:
      "Sistema de gestão comercial e operacional para empresas de higienização de estofados.",
    logo: null,
  },
];

/** Produtos visíveis para o usuário. Conta nova sem nada continua indo ao LeadFlow (onboarding atual). */
export function availableProducts(p: UserProducts): ProductKey[] {
  const keys: ProductKey[] = [];
  if (p.leadflow || !p.flowclean) keys.push("leadflow");
  if (p.flowclean) keys.push("flowclean");
  return keys;
}

/** Rota de entrada de cada produto, considerando o papel no FlowClean. */
export function productEntry(
  key: ProductKey,
  p: UserProducts,
): "/flowclean/app" | "/flowclean" | "/dashboard" {
  if (key === "flowclean") return p.flowclean?.role === "cleaner" ? "/flowclean/app" : "/flowclean";
  return "/dashboard";
}
