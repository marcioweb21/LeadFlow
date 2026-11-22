import { getFcSession, getMyProducts } from "@/lib/flowclean.functions";

/** Produtos liberados ao usuário (LeadFlow, FlowClean…). */
export const myProductsQuery = {
  queryKey: ["my-products"],
  queryFn: () => getMyProducts(),
  staleTime: 5 * 60 * 1000,
};

/** Sessão do FlowClean: papel, empresa e nome do usuário. */
export const fcSessionQuery = {
  queryKey: ["fc", "session"],
  queryFn: () => getFcSession(),
  staleTime: 5 * 60 * 1000,
};
