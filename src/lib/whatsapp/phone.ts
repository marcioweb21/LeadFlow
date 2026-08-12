/** Normalização de telefone — usada no cliente e no servidor. */
export function normalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  let digits = String(raw).replace(/\D/g, "");
  if (!digits) return null;
  digits = digits.replace(/^0+/, "");
  // números brasileiros sem DDI
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

export function formatPhone(normalized?: string | null): string {
  if (!normalized) return "—";
  const d = normalized.replace(/\D/g, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) {
    const ddd = d.slice(2, 4);
    const rest = d.slice(4);
    const mid = rest.length === 9 ? rest.slice(0, 5) : rest.slice(0, 4);
    const end = rest.length === 9 ? rest.slice(5) : rest.slice(4);
    return `+55 (${ddd}) ${mid}-${end}`;
  }
  return `+${d}`;
}

export const CONVERSATION_STATUS: Record<string, { label: string; dot: string }> = {
  aguardando_primeiro_contato: { label: "Aguardando primeiro contato", dot: "bg-yellow-400" },
  primeiro_contato: { label: "Primeiro contato realizado", dot: "bg-blue-500" },
  aguardando_resposta: { label: "Aguardando resposta", dot: "bg-orange-400" },
  conversando: { label: "Conversando", dot: "bg-green-500" },
  agendamento: { label: "Agendamento em andamento", dot: "bg-purple-500" },
  sem_resposta: { label: "Sem resposta", dot: "bg-red-500" },
  encerrada: { label: "Encerrada", dot: "bg-neutral-500" },
};

/**
 * Telefone vindo do provedor (webhook/sincronização) já está em formato internacional.
 * Não assumimos DDI brasileiro aqui — isso quebrava números estrangeiros.
 * Identificadores internos (@lid) são rejeitados.
 */
export function providerPhone(raw?: string | null): string | null {
  if (!raw) return null;
  const value = String(raw);
  if (value.includes("@lid")) return null;
  const digits = value.split("@")[0]!.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}
