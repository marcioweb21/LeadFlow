import { Monitor, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { quizTokens, type QuizTheme } from "@/lib/quiz-theme";
import { QuizCanvas, QuizRequiredMark, QuizStepBadge, QuizSubmitRow } from "@/components/quiz/quiz-canvas";
import { RichTextView } from "@/components/rich-text-view";
import { hasChoices, type BuilderQuestion } from "@/components/quiz/builder-types";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export type BuilderCanvasProps = {
  theme: QuizTheme;
  question: BuilderQuestion | undefined;
  index: number;
  total: number;
  device: "desktop" | "mobile";
  onDeviceChange: (device: "desktop" | "mobile") => void;
};

/** Centro do construtor: mostra a pergunta selecionada como o lead vai vê-la. */
export function BuilderCanvas({ theme, question, index, total, device, onDeviceChange }: BuilderCanvasProps) {
  const t = quizTokens(theme);
  const bullets = ((question?.config?.["bullets"] as { icon: string; text: string }[] | undefined) ?? []).filter((b) => b.text);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex justify-center">
        <div className="flex gap-1 rounded-full bg-muted p-1">
          {(
            [
              ["desktop", "Desktop", Monitor],
              ["mobile", "Mobile", Smartphone],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => onDeviceChange(key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                device === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-start justify-center overflow-auto">
        <div
          className="w-full overflow-hidden rounded-2xl border border-border shadow-sm transition-all"
          style={{ maxWidth: device === "mobile" ? 390 : 900, height: device === "mobile" ? 640 : 520 }}
        >
          {!question ? (
            <div className="grid h-full place-items-center bg-muted/40 px-8 text-center text-sm text-muted-foreground">
              Selecione uma pergunta na estrutura para visualizá-la aqui.
            </div>
          ) : (
            <QuizCanvas theme={theme} step={index + 1} total={total} compact canNext canPrev={index > 0}>
              {question.type === "content" ? (
                <div>
                  <RichTextView
                    html={question.config?.["labelHtml"] as string}
                    legacy={question.label}
                    className="text-xl font-semibold leading-tight sm:text-2xl [&>p]:m-0"
                  />
                  <RichTextView
                    html={question.config?.["descriptionHtml"] as string}
                    legacy={question.description ?? null}
                    className="mt-3 text-sm opacity-80"
                  />
                  {bullets.length > 0 && (
                    <ul className="mt-4 space-y-1.5 text-sm">
                      {bullets.map((b, i) => (
                        <li key={i} className="flex gap-2">
                          <span>{b.icon || "•"}</span>
                          <span>{b.text}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <QuizSubmitRow
                    theme={theme}
                    label={(question.config?.["ctaLabel"] as string) || "Continuar"}
                    hint={false}
                    compact
                  />
                </div>
              ) : (
                <div>
                  <div className="flex items-start gap-3">
                    <div className="pt-0.5">
                      <QuizStepBadge theme={theme} n={index + 1} compact />
                    </div>
                    <h3 className="text-xl font-semibold leading-tight sm:text-2xl">
                      <RichTextView
                        as="span"
                        html={question.config?.["labelHtml"] as string}
                        legacy={question.label || "Sua pergunta aparece aqui"}
                        className="[&>p]:inline [&>p]:m-0"
                      />
                      {question.required && <QuizRequiredMark theme={theme} />}
                    </h3>
                  </div>

                  {question.description && <p className="mt-2 text-sm opacity-75">{question.description}</p>}

                  {hasChoices(question) ? (
                    <div className="mt-5 space-y-2">
                      {(question.options.length ? question.options : [{ label: "Opção", value: "", score: 0, position: 0 }]).map((o, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 px-3 py-2.5 text-sm"
                          style={{ backgroundColor: t.surface, borderRadius: t.radius }}
                        >
                          <span
                            className="grid h-6 w-6 shrink-0 place-items-center text-[11px] font-semibold"
                            style={{ backgroundColor: theme.accent, color: t.accentText, borderRadius: 6 }}
                          >
                            {LETTERS[i] ?? "?"}
                          </span>
                          <span className="truncate">{o.label || "Texto da opção"}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className="mt-6 pb-2 text-base opacity-70"
                      style={
                        theme.fieldStyle === "line"
                          ? { backgroundColor: t.surface, borderBottom: `2px solid ${theme.accent}`, borderRadius: t.radius, padding: "8px 12px" }
                          : { borderBottom: `${theme.fieldStyle === "minimal" ? 1 : 2}px solid ${theme.accent}` }
                      }
                    >
                      {question.placeholder || "Digite sua resposta..."}
                    </div>
                  )}

                  <QuizSubmitRow theme={theme} label="OK" compact />
                </div>
              )}
            </QuizCanvas>
          )}
        </div>
      </div>
    </div>
  );
}
