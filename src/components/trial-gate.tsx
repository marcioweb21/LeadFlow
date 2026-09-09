import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, Lock } from "lucide-react";
import { getMyTrialState } from "@/lib/test-accounts.functions";
import { getMyVeazzyAccess } from "@/lib/business.functions";
import { veazzyAccessLabel } from "@/lib/workspace-type";

export const veazzyAccessQuery = {
  queryKey: ["my-veazzy-access"],
  queryFn: () => getMyVeazzyAccess(),
  refetchInterval: 10 * 60 * 1000,
};

export const trialStateQuery = {
  queryKey: ["my-trial-state"],
  queryFn: () => getMyTrialState(),
  refetchInterval: 5 * 60 * 1000,
};

/** Texto do prazo restante. O cálculo base vem do servidor (msLeft). */
function formatRemaining(msLeft: number | null): string {
  if (msLeft == null) return "Teste sem prazo definido";
  if (msLeft <= 0) return "Teste expirado";
  const hours = Math.floor(msLeft / 3600000);
  if (hours < 24) {
    if (hours < 1) return `Seu acesso de teste expira em ${Math.max(1, Math.floor(msLeft / 60000))} minutos`;
    return `Seu acesso de teste expira em ${hours} ${hours === 1 ? "hora" : "horas"}`;
  }
  const days = Math.floor(hours / 24);
  return `Seu acesso de teste expira em ${days} ${days === 1 ? "dia" : "dias"}`;
}

/**
 * Indicador do topo. Contas de teste veem o prazo do teste; clientes oficiais
 * da Veazzy veem a identificação de acesso oficial, nunca linguagem de teste.
 */
export function TrialBanner() {
  const { data } = useQuery(trialStateQuery);
  const { data: veazzy } = useQuery(veazzyAccessQuery);
  const [, tick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, []);

  if (veazzy?.isVeazzyClient) {
    return (
      <div className="flex items-center gap-2 border-b border-emerald-500/25 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 lg:px-8">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        <span className="uppercase tracking-wide">Cliente Veazzy</span>
        <span className="text-emerald-700/80 dark:text-emerald-400/80">
          {veazzyAccessLabel(veazzy.msLeft ?? null)}
        </span>
      </div>
    );
  }

  if (!data?.isTest || data.status !== "active") return null;
  const urgent = data.msLeft != null && data.msLeft <= 2 * 86400000;

  return (
    <div
      className={
        urgent
          ? "flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-1.5 text-xs text-destructive lg:px-8"
          : "flex items-center gap-2 border-b border-border bg-muted/60 px-4 py-1.5 text-xs text-muted-foreground lg:px-8"
      }
    >
      <Clock className="h-3.5 w-3.5" />
      <span>{formatRemaining(data.msLeft)}</span>
    </div>
  );
}

const MESSAGES: Record<string, { title: string; text: string }> = {
  pending: {
    title: "Solicitação em análise",
    text: "Sua solicitação foi enviada. Aguarde a aprovação do administrador para começar a usar o Lead Flow.",
  },
  expired: {
    title: "Seu período de teste terminou",
    text: "Seu acesso de teste ao Lead Flow expirou. Entre em contato com o administrador para solicitar uma extensão ou contratar um plano.",
  },
  suspended: {
    title: "Conta suspensa",
    text: "Esta conta está temporariamente suspensa. Entre em contato com o administrador.",
  },
  revoked: {
    title: "Acesso revogado",
    text: "O acesso desta conta foi revogado. Seus dados permanecem preservados. Entre em contato com o administrador.",
  },
};

/** Bloqueia o CRM quando a conta de teste não está ativa. Decisão vem do servidor. */
export function TrialGate({ children }: { children: ReactNode }) {
  const { data, isLoading } = useQuery(trialStateQuery);
  if (isLoading || !data?.isTest || !data.blocked) return <>{children}</>;

  const message = MESSAGES[data.status] ?? MESSAGES["expired"]!;

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Lock className="h-5 w-5" />
      </span>
      <h2 className="text-lg font-semibold">{message.title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{message.text}</p>
      <a
        className="mt-2 rounded-md border px-4 py-2 text-sm hover:bg-muted"
        href="mailto:joaoemanuel.mkt@gmail.com?subject=Extens%C3%A3o%20do%20teste%20Lead%20Flow"
      >
        Solicitar extensão
      </a>
    </div>
  );
}
