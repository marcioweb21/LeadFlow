import { Copy, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RichTextEditor } from "@/components/rich-text-editor";
import { displayHtml, htmlToText } from "@/lib/rich-text";
import {
  FIELD_KEY_OPTIONS,
  QUESTION_TYPES,
  hasChoices,
  type BuilderOption,
  type BuilderQuestion,
} from "@/components/quiz/builder-types";

type Bullet = { icon: string; text: string };
const bulletsOf = (q: BuilderQuestion): Bullet[] => (q.config?.["bullets"] as Bullet[] | undefined) ?? [];

function Section({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="space-y-3 border-t border-border pt-4 first:border-0 first:pt-0">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
        {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export type QuestionPropertiesProps = {
  question: BuilderQuestion | undefined;
  onChange: (patch: Partial<BuilderQuestion>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
};

/** Coluna direita: todas as propriedades da pergunta selecionada. */
export function QuestionProperties({ question, onChange, onDelete, onDuplicate }: QuestionPropertiesProps) {
  if (!question) {
    return (
      <div className="grid h-full place-items-center px-6 text-center text-sm text-muted-foreground">
        Nenhuma pergunta selecionada.
      </div>
    );
  }
  const q = question;

  const patchOptions = (options: BuilderOption[]) => onChange({ options: options.map((o, i) => ({ ...o, position: i })) });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 pb-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Propriedades</p>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Duplicar" onClick={onDuplicate}>
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Excluir" onClick={onDelete}>
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <Section title="Conteúdo">
          <div className="space-y-1.5">
            <Label className="text-xs">{q.type === "content" ? "Título" : "Enunciado"}</Label>
            <RichTextEditor
              value={displayHtml(q.config?.["labelHtml"] as string, q.label)}
              placeholder={q.type === "content" ? "Título do bloco" : "Enunciado da pergunta"}
              minHeight={70}
              onChange={(html) => onChange({ label: htmlToText(html), config: { ...q.config, labelHtml: html } })}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Tipo de resposta</Label>
            <select
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={q.type}
              onChange={(e) => onChange({ type: e.target.value })}
            >
              {QUESTION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </Section>

        {q.type !== "content" && (
          <Section title="Configuração">
            <div className="flex items-center justify-between gap-3">
              <Label className="text-sm font-normal">Pergunta obrigatória</Label>
              <Switch checked={q.required} onCheckedChange={(v) => onChange({ required: v })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Texto de apoio (opcional)</Label>
              <Input
                value={q.description ?? ""}
                placeholder="Explique a pergunta em uma linha"
                onChange={(e) => onChange({ description: e.target.value })}
              />
            </div>
            {!hasChoices(q) && (
              <div className="space-y-1.5">
                <Label className="text-xs">Texto do campo (placeholder)</Label>
                <Input
                  value={q.placeholder ?? ""}
                  placeholder="Digite sua resposta..."
                  onChange={(e) => onChange({ placeholder: e.target.value })}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs">Mapear para campo do lead</Label>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={q.field_key ?? ""}
                onChange={(e) => onChange({ field_key: e.target.value || null })}
              >
                {FIELD_KEY_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </Section>
        )}

        {hasChoices(q) && (
          <Section title="Opções e pontuação" hint="A pontuação de cada opção alimenta a classificação do lead.">
            {q.options.map((o, oi) => (
              <div key={oi} className="flex items-center gap-1.5">
                <Input
                  className="flex-1"
                  value={o.label}
                  placeholder="Texto da opção"
                  onChange={(e) => patchOptions(q.options.map((x, i) => (i === oi ? { ...x, label: e.target.value, value: e.target.value } : x)))}
                />
                <Input
                  className="w-16"
                  type="number"
                  aria-label="Pontuação"
                  value={o.score}
                  onChange={(e) => patchOptions(q.options.map((x, i) => (i === oi ? { ...x, score: Number(e.target.value) } : x)))}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 shrink-0"
                  aria-label="Duplicar opção"
                  onClick={() => patchOptions([...q.options.slice(0, oi + 1), { ...o }, ...q.options.slice(oi + 1)])}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 shrink-0"
                  aria-label="Excluir opção"
                  onClick={() => patchOptions(q.options.filter((_, i) => i !== oi))}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => patchOptions([...q.options, { label: "", value: "", score: 0, position: q.options.length }])}>
              <Plus className="mr-1.5 h-4 w-4" /> Adicionar opção
            </Button>
          </Section>
        )}

        {q.type === "content" && (
          <Section title="Bloco de conteúdo">
            <div className="space-y-1.5">
              <Label className="text-xs">Texto de apoio</Label>
              <RichTextEditor
                value={displayHtml(q.config?.["descriptionHtml"] as string, q.description)}
                placeholder="Parágrafo opcional exibido abaixo do título"
                onChange={(html) => onChange({ description: htmlToText(html), config: { ...q.config, descriptionHtml: html } })}
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Itens da lista</Label>
              {bulletsOf(q).map((b, bi) => (
                <div key={bi} className="flex gap-1.5">
                  <Input
                    className="w-14 text-center"
                    value={b.icon}
                    placeholder="🎯"
                    onChange={(e) =>
                      onChange({ config: { ...q.config, bullets: bulletsOf(q).map((x, i) => (i === bi ? { ...x, icon: e.target.value } : x)) } })
                    }
                  />
                  <Input
                    className="flex-1"
                    value={b.text}
                    placeholder="Texto do item"
                    onChange={(e) =>
                      onChange({ config: { ...q.config, bullets: bulletsOf(q).map((x, i) => (i === bi ? { ...x, text: e.target.value } : x)) } })
                    }
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 shrink-0"
                    aria-label="Remover item"
                    onClick={() => onChange({ config: { ...q.config, bullets: bulletsOf(q).filter((_, i) => i !== bi) } })}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
              <Button
                size="sm"
                variant="outline"
                onClick={() => onChange({ config: { ...q.config, bullets: [...bulletsOf(q), { icon: "•", text: "" }] } })}
              >
                <Plus className="mr-1.5 h-4 w-4" /> Adicionar item
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Observação final</Label>
              <RichTextEditor
                value={displayHtml(q.config?.["footnoteHtml"] as string, q.config?.["footnote"] as string)}
                placeholder="Observação exibida abaixo da lista"
                minHeight={60}
                onChange={(html) => onChange({ config: { ...q.config, footnote: htmlToText(html), footnoteHtml: html } })}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Texto do botão</Label>
              <Input
                value={(q.config?.["ctaLabel"] as string) ?? ""}
                placeholder="Continuar"
                onChange={(e) => onChange({ config: { ...q.config, ctaLabel: e.target.value } })}
              />
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}
