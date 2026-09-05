import type { CSSProperties, ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { quizGlowLayers, quizTokens, type QuizTheme } from "@/lib/quiz-theme";

export type QuizCanvasProps = {
  theme: QuizTheme;
  /** Etapa atual (1-based) e total, usados no progresso. */
  step: number;
  total: number;
  children: ReactNode;
  onPrev?: () => void;
  onNext?: () => void;
  canPrev?: boolean;
  canNext?: boolean;
  /** Preview embutido: remove min-h-screen e reduz escala tipográfica. */
  compact?: boolean;
  className?: string;
};

/**
 * Casca visual do formulário em tela cheia: fundo, logo, progresso,
 * navegação inferior direita e área central da pergunta.
 * Não contém lógica de perguntas — apenas apresentação.
 */
export function QuizCanvas({
  theme,
  step,
  total,
  children,
  onPrev,
  onNext,
  canPrev = false,
  canNext = false,
  compact = false,
  className,
}: QuizCanvasProps) {
  const t = quizTokens(theme);
  const glow = quizGlowLayers(theme);
  const pct = total > 0 ? Math.min(100, Math.round((step / total) * 100)) : 0;

  const navBase: CSSProperties = { borderRadius: t.radius };

  return (
    <div
      className={cn("relative flex w-full flex-col overflow-hidden", compact ? "h-full" : "min-h-[100dvh]", className)}
      style={{ ...t.backgroundStyle, color: t.text }}
    >
      {/* Iluminação de fundo (atrás de todo o conteúdo) */}
      {glow.length > 0 && (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {glow.map((l) => (
            <div key={l.key} className={l.className} style={l.style} />
          ))}
        </div>
      )}

      {/* Progresso discreto no topo */}
      <div className="absolute inset-x-0 top-0 z-10 h-[3px]" style={{ backgroundColor: t.surface }}>
        <div className="h-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: t.accent }} />
      </div>

      {/* Logo */}
      <header
        className={cn(
          "relative z-10 flex shrink-0 items-center px-6 pt-6 sm:px-10 sm:pt-8",
          theme.logoPosition === "center" ? "justify-center" : "justify-start",
        )}
        style={{ paddingTop: compact ? 18 : undefined }}
      >
        {theme.logoUrl ? (
          <img src={theme.logoUrl} alt="Logo" className={cn("w-auto object-contain", compact ? "h-6" : "h-8 sm:h-10")} />
        ) : (
          <span className="text-xs font-medium tracking-wide" style={{ color: t.subtleText }}>
            {step} de {total || 1}
          </span>
        )}
      </header>

      {/* Pergunta */}
      <main className="relative z-10 flex flex-1 items-center px-6 py-10 sm:px-10">
        <div className="mx-auto w-full" style={{ maxWidth: compact ? 520 : 800 }}>
          {children}
        </div>
      </main>

      {/* Rodapé: contagem + navegação */}
      <footer
        className="relative z-10 flex shrink-0 items-end justify-between gap-4 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-10"
        style={{ paddingBottom: compact ? 16 : undefined }}
      >
        {theme.logoUrl ? (
          <span className="text-xs" style={{ color: t.subtleText }}>
            {step} de {total || 1}
          </span>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Pergunta anterior"
            disabled={!canPrev}
            onClick={onPrev}
            className="flex h-11 w-11 items-center justify-center transition-opacity disabled:opacity-30"
            style={{ ...navBase, backgroundColor: t.surface, color: t.text }}
          >
            <ChevronUp className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Próxima pergunta"
            disabled={!canNext}
            onClick={onNext}
            className="flex h-11 w-11 items-center justify-center transition-opacity disabled:opacity-40"
            style={{ ...navBase, backgroundColor: t.accent, color: t.accentText }}
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        </div>
      </footer>
    </div>
  );
}

/** Asterisco de obrigatoriedade — sempre renderizado da mesma forma no quiz e no preview. */
export function QuizRequiredMark({ theme, className }: { theme: QuizTheme; className?: string }) {
  return (
    <span
      className={cn("select-none whitespace-nowrap", className)}
      style={{ color: theme.accent, marginLeft: "0.15em" }}
    >
      *
    </span>
  );
}

/** Selo numerado que antecede a pergunta. */
export function QuizStepBadge({ theme, n, compact }: { theme: QuizTheme; n: number; compact?: boolean }) {
  const t = quizTokens(theme);
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center font-semibold", compact ? "h-6 w-6 text-xs" : "h-9 w-9 text-sm")}
      style={{ backgroundColor: t.accent, color: t.accentText, borderRadius: theme.radius === "lg" ? "9999px" : "8px" }}
    >
      {n}
    </span>
  );
}

/** Botão OK + dica "pressione Enter". */
export function QuizSubmitRow({
  theme,
  label,
  disabled,
  onClick,
  hint = true,
  compact,
}: {
  theme: QuizTheme;
  label: string;
  disabled?: boolean;
  onClick?: () => void;
  hint?: boolean;
  compact?: boolean;
}) {
  const t = quizTokens(theme);
  return (
    <div className={cn("flex items-center gap-4", compact ? "mt-5" : "mt-8")}>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className={cn("font-bold transition-opacity hover:opacity-90 disabled:opacity-40", compact ? "px-5 py-2 text-xs" : "px-8 py-3 text-sm")}
        style={{ backgroundColor: t.accent, color: t.accentText, borderRadius: t.radius }}
      >
        {label}
      </button>
      {hint && (
        <span className="hidden items-center gap-2 text-xs sm:inline-flex" style={{ color: t.subtleText }}>
          pressione
          <span className="rounded px-2 py-1 font-mono text-[10px]" style={{ backgroundColor: t.surface }}>
            Enter ↵
          </span>
        </span>
      )}
    </div>
  );
}
