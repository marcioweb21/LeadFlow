import { useMemo } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Copy,
  Flag,
  GitBranch,
  MessageSquare,
  Plug,
  Plus,
  Trash2,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  BLOCK_LABELS,
  CLASSIFICATIONS,
  OPERATORS,
  QUESTION_TYPES,
  blockTitle,
  duplicateBlock,
  flatBlocks,
  newBlock,
  uid,
  type FlowBlock,
  type FlowDoc,
  type FlowStep,
  type Operator,
  type QuestionType,
} from "@/lib/flow/types";

export const BLOCK_ICONS: Record<FlowBlock["kind"], typeof HelpCircle> = {
  question: HelpCircle,
  condition: GitBranch,
  message: MessageSquare,
  calendar: CalendarDays,
  end: Flag,
  integration: Plug,
};

interface Props {
  doc: FlowDoc;
  onChange: (doc: FlowDoc) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  calendars: { id: string; name: string; slug: string }[];
}

function clone(doc: FlowDoc): FlowDoc {
  return JSON.parse(JSON.stringify(doc));
}

export function FlowBuilder({ doc, onChange, selectedId, onSelect, calendars }: Props) {
  const selected = useMemo(() => flatBlocks(doc).find((f) => f.block.id === selectedId) ?? null, [doc, selectedId]);

  const update = (fn: (next: FlowDoc) => void) => {
    const next = clone(doc);
    fn(next);
    onChange(next);
  };

  const addStep = () =>
    update((next) => {
      next.steps.push({ id: uid("step"), name: `Etapa ${next.steps.length + 1}`, blocks: [] });
    });

  const moveStep = (index: number, dir: -1 | 1) =>
    update((next) => {
      const target = index + dir;
      if (target < 0 || target >= next.steps.length) return;
      const [s] = next.steps.splice(index, 1);
      next.steps.splice(target, 0, s!);
    });

  const addBlock = (stepId: string, kind: FlowBlock["kind"]) =>
    update((next) => {
      const step = next.steps.find((s) => s.id === stepId);
      if (!step) return;
      const block = newBlock(kind);
      step.blocks.push(block);
      queueMicrotask(() => onSelect(block.id));
    });

  const removeBlock = (blockId: string) =>
    update((next) => {
      for (const step of next.steps) step.blocks = step.blocks.filter((b) => b.id !== blockId);
      if (selectedId === blockId) queueMicrotask(() => onSelect(null));
    });

  const dupBlock = (blockId: string) =>
    update((next) => {
      for (const step of next.steps) {
        const i = step.blocks.findIndex((b) => b.id === blockId);
        if (i >= 0) step.blocks.splice(i + 1, 0, duplicateBlock(step.blocks[i]!));
      }
    });

  const moveBlock = (stepIndex: number, blockIndex: number, dir: -1 | 1) =>
    update((next) => {
      const step = next.steps[stepIndex]!;
      const target = blockIndex + dir;
      if (target < 0 || target >= step.blocks.length) return;
      const [b] = step.blocks.splice(blockIndex, 1);
      step.blocks.splice(target, 0, b!);
    });

  const patchBlock = (blockId: string, patch: Partial<FlowBlock>) =>
    update((next) => {
      for (const step of next.steps) {
        const b = step.blocks.find((x) => x.id === blockId);
        if (b) Object.assign(b, patch);
      }
    });

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)_360px]">
      {/* Etapas */}
      <aside className="rounded-2xl border bg-card p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Páginas / Etapas</span>
        </div>
        <div className="space-y-1">
          {doc.steps.map((step, i) => (
            <div key={step.id} className="rounded-xl border bg-background/60 p-2">
              <div className="flex items-center gap-1">
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary/10 text-[11px] font-bold text-primary">{i + 1}</span>
                <Input
                  value={step.name}
                  onChange={(e) =>
                    update((next) => {
                      next.steps[i]!.name = e.target.value;
                    })
                  }
                  className="h-7 border-0 bg-transparent px-1 text-sm font-medium focus-visible:ring-0"
                />
                <Button variant="ghost" size="icon" className="size-6" onClick={() => moveStep(i, -1)} title="Mover para cima">
                  <ArrowUp className="size-3" />
                </Button>
                <Button variant="ghost" size="icon" className="size-6" onClick={() => moveStep(i, 1)} title="Mover para baixo">
                  <ArrowDown className="size-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6"
                  title="Duplicar etapa"
                  onClick={() =>
                    update((next) => {
                      const copy: FlowStep = {
                        id: uid("step"),
                        name: `${step.name} (cópia)`,
                        blocks: step.blocks.map((b) => duplicateBlock(b)),
                      };
                      next.steps.splice(i + 1, 0, copy);
                    })
                  }
                >
                  <Copy className="size-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6 text-destructive"
                  title="Excluir etapa"
                  onClick={() =>
                    update((next) => {
                      next.steps.splice(i, 1);
                    })
                  }
                >
                  <Trash2 className="size-3" />
                </Button>
              </div>
              <p className="px-7 text-[11px] text-muted-foreground">{step.blocks.length} bloco(s)</p>
            </div>
          ))}
        </div>
        <Button variant="outline" size="sm" className="mt-3 w-full" onClick={addStep}>
          <Plus className="mr-1 size-3.5" /> Adicionar etapa
        </Button>
      </aside>

      {/* Blocos */}
      <div className="space-y-4">
        {doc.steps.map((step, si) => (
          <section key={step.id} className="rounded-2xl border bg-card p-4">
            <header className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">{step.name}</h3>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(BLOCK_LABELS) as FlowBlock["kind"][]).map((kind) => {
                  const Icon = BLOCK_ICONS[kind];
                  return (
                    <Button key={kind} variant="outline" size="sm" className="h-7 px-2 text-[11px]" onClick={() => addBlock(step.id, kind)}>
                      <Icon className="mr-1 size-3" /> {BLOCK_LABELS[kind]}
                    </Button>
                  );
                })}
              </div>
            </header>
            <div className="space-y-2">
              {step.blocks.length === 0 && <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">Nenhum bloco nesta etapa.</p>}
              {step.blocks.map((block, bi) => {
                const Icon = BLOCK_ICONS[block.kind];
                return (
                  <div
                    key={block.id}
                    onClick={() => onSelect(block.id)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border bg-background/70 p-3 transition",
                      selectedId === block.id ? "border-primary ring-2 ring-primary/20" : "hover:border-primary/40",
                    )}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{blockTitle(block)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {BLOCK_LABELS[block.kind]}
                        {block.kind === "question" && ` · ${QUESTION_TYPES.find((t) => t.value === block.type)?.label}`}
                        {" · "}
                        <code className="text-[10px]">{block.id}</code>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="icon" className="size-7" onClick={() => moveBlock(si, bi, -1)}>
                        <ArrowUp className="size-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-7" onClick={() => moveBlock(si, bi, 1)}>
                        <ArrowDown className="size-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-7" onClick={() => dupBlock(block.id)}>
                        <Copy className="size-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={() => removeBlock(block.id)}>
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Propriedades */}
      <aside className="lg:sticky lg:top-4 lg:self-start">
        <BlockProperties doc={doc} selected={selected} patch={patchBlock} update={update} calendars={calendars} />
      </aside>
    </div>
  );
}

export function BlockProperties({
  doc,
  selected,
  patch,
  update,
  calendars,
}: {
  doc: FlowDoc;
  selected: { block: FlowBlock; step: FlowStep; index: number } | null;
  patch: (id: string, patch: Partial<FlowBlock>) => void;
  update: (fn: (next: FlowDoc) => void) => void;
  calendars: { id: string; name: string; slug: string }[];
}) {
  const targets = useMemo(() => {
    const items: { value: string; label: string }[] = [{ value: "", label: "Seguir para o próximo bloco" }];
    for (const step of doc.steps) {
      for (const b of step.blocks) items.push({ value: b.id, label: `${step.name} · ${blockTitle(b)}` });
    }
    items.push({ value: "end", label: "Finalizar fluxo" });
    return items;
  }, [doc]);

  const questionKeys = useMemo(
    () => flatBlocks(doc).filter((f) => f.block.kind === "question").map((f) => ({ key: (f.block as any).key as string, label: blockTitle(f.block) })),
    [doc],
  );

  if (!selected) {
    return (
      <div className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
        Selecione um bloco para editar suas propriedades.
        <p className="mt-2 text-xs">Variáveis disponíveis: {questionKeys.map((q) => `{{${q.key}}}`).join(", ") || "—"}</p>
      </div>
    );
  }

  const block = selected.block;
  const set = (p: Partial<FlowBlock>) => patch(block.id, p);
  const Select = ({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) => (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 w-full rounded-lg border bg-background px-2 text-sm"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="max-h-[calc(100vh-8rem)] space-y-4 overflow-y-auto rounded-2xl border bg-card p-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{BLOCK_LABELS[block.kind]} selecionada</p>
        <p className="text-sm font-semibold">{selected.step.name}</p>
        <code className="text-[10px] text-muted-foreground">{block.id}</code>
      </div>

      {block.kind === "question" && (
        <>
          <div className="space-y-1">
            <Label className="text-xs">Pergunta</Label>
            <Textarea rows={2} value={block.label} onChange={(e) => set({ label: e.target.value } as any)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Descrição</Label>
            <Textarea rows={2} value={block.description ?? ""} onChange={(e) => set({ description: e.target.value } as any)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Tipo</Label>
              <Select value={block.type} onChange={(v) => set({ type: v as QuestionType } as any)} options={QUESTION_TYPES.map((t) => ({ value: t.value, label: t.label }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Variável</Label>
              <Input value={block.key} onChange={(e) => set({ key: e.target.value.replace(/\s/g, "_") } as any)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Campo do CRM (opcional)</Label>
            <Select
              value={block.fieldKey ?? ""}
              onChange={(v) => set({ fieldKey: v || null } as any)}
              options={[
                { value: "", label: "Nenhum" },
                { value: "name", label: "Nome" },
                { value: "email", label: "E-mail" },
                { value: "whatsapp", label: "WhatsApp" },
                { value: "company", label: "Empresa" },
                { value: "instagram", label: "Instagram" },
              ]}
            />
          </div>
          <label className="flex items-center justify-between rounded-lg border p-2 text-sm">
            Obrigatória
            <Switch checked={block.required} onCheckedChange={(v) => set({ required: v } as any)} />
          </label>

          {["single", "multiple", "boolean"].includes(block.type) && (
            <div className="space-y-2">
              <Label className="text-xs">Opções de resposta</Label>
              {block.options.map((opt, oi) => (
                <div key={opt.id} className="space-y-1 rounded-xl border p-2">
                  <div className="flex gap-1">
                    <Input
                      value={opt.label}
                      placeholder="Texto"
                      onChange={(e) =>
                        update((next) => {
                          const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                          b.options[oi].label = e.target.value;
                          if (!b.options[oi].value) b.options[oi].value = e.target.value.toLowerCase();
                        })
                      }
                    />
                    <Input
                      className="w-16"
                      type="number"
                      value={opt.score}
                      onChange={(e) =>
                        update((next) => {
                          const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                          b.options[oi].score = Number(e.target.value);
                        })
                      }
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() =>
                        update((next) => {
                          const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                          b.options.splice(oi, 1);
                        })
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <Input
                      placeholder="Tag"
                      value={opt.tag ?? ""}
                      onChange={(e) =>
                        update((next) => {
                          const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                          b.options[oi].tag = e.target.value || null;
                        })
                      }
                    />
                    <Select
                      value={opt.classification ?? ""}
                      onChange={(v) =>
                        update((next) => {
                          const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                          b.options[oi].classification = v || null;
                        })
                      }
                      options={[{ value: "", label: "Sem classificação" }, ...CLASSIFICATIONS.map((c) => ({ value: c, label: c }))]}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-muted-foreground">Ir para</span>
                    <Select
                      value={opt.next ?? ""}
                      onChange={(v) =>
                        update((next) => {
                          const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                          b.options[oi].next = v || null;
                        })
                      }
                      options={targets}
                    />
                  </div>
                  <code className="text-[10px] text-muted-foreground">{opt.id}</code>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() =>
                  update((next) => {
                    const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                    b.options.push({ id: uid("answer"), label: "Nova opção", value: `opcao_${b.options.length + 1}`, score: 0 });
                  })
                }
              >
                <Plus className="mr-1 size-3.5" /> Adicionar opção
              </Button>
            </div>
          )}

          {block.type === "slider" && (
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Mín</Label>
                <Input type="number" value={block.min ?? 0} onChange={(e) => set({ min: Number(e.target.value) } as any)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Máx</Label>
                <Input type="number" value={block.max ?? 10} onChange={(e) => set({ max: Number(e.target.value) } as any)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Passo</Label>
                <Input type="number" value={block.step ?? 1} onChange={(e) => set({ step: Number(e.target.value) } as any)} />
              </div>
            </div>
          )}
        </>
      )}

      {block.kind === "condition" && (
        <>
          <div className="space-y-1">
            <Label className="text-xs">Nome da condição</Label>
            <Input value={block.name} onChange={(e) => set({ name: e.target.value } as any)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Combinar regras com</Label>
            <Select value={block.mode} onChange={(v) => set({ mode: v as "and" | "or" } as any)} options={[{ value: "and", label: "E (todas)" }, { value: "or", label: "OU (qualquer)" }]} />
          </div>
          <div className="space-y-2">
            {block.rules.map((rule, ri) => (
              <div key={rule.id} className="space-y-1 rounded-xl border p-2">
                <Select
                  value={rule.field}
                  onChange={(v) =>
                    update((next) => {
                      const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                      b.rules[ri].field = v;
                    })
                  }
                  options={[{ value: "", label: "Selecione a variável" }, ...questionKeys.map((q) => ({ value: q.key, label: `{{${q.key}}} — ${q.label}` }))]}
                />
                <div className="flex gap-1">
                  <Select
                    value={rule.operator}
                    onChange={(v) =>
                      update((next) => {
                        const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                        b.rules[ri].operator = v as Operator;
                      })
                    }
                    options={OPERATORS}
                  />
                  <Input
                    value={rule.value}
                    placeholder="Valor"
                    onChange={(e) =>
                      update((next) => {
                        const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                        b.rules[ri].value = e.target.value;
                      })
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive"
                    onClick={() =>
                      update((next) => {
                        const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                        b.rules.splice(ri, 1);
                      })
                    }
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() =>
                update((next) => {
                  const b = flatBlocks(next).find((f) => f.block.id === block.id)!.block as any;
                  b.rules.push({ id: uid("rule"), field: "", operator: "eq", value: "" });
                })
              }
            >
              <Plus className="mr-1 size-3.5" /> Adicionar condição
            </Button>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Se verdadeiro, ir para</Label>
            <Select value={block.thenNext ?? ""} onChange={(v) => set({ thenNext: v || null } as any)} options={targets} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Se falso, ir para</Label>
            <Select value={block.elseNext ?? ""} onChange={(v) => set({ elseNext: v || null } as any)} options={targets} />
          </div>
        </>
      )}

      {block.kind === "message" && (
        <>
          <div className="space-y-1">
            <Label className="text-xs">Título</Label>
            <Input value={block.title} onChange={(e) => set({ title: e.target.value } as any)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Texto</Label>
            <Textarea rows={4} value={block.text} onChange={(e) => set({ text: e.target.value } as any)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Botão</Label>
              <Input value={block.buttonLabel ?? ""} onChange={(e) => set({ buttonLabel: e.target.value } as any)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Ação do botão</Label>
              <Select
                value={block.action}
                onChange={(v) => set({ action: v as any } as any)}
                options={[
                  { value: "next", label: "Continuar fluxo" },
                  { value: "calendar", label: "Mostrar calendário" },
                  { value: "end", label: "Finalizar formulário" },
                  { value: "redirect", label: "Redirecionar" },
                ]}
              />
            </div>
          </div>
          {block.action === "redirect" && (
            <div className="space-y-1">
              <Label className="text-xs">URL de redirecionamento</Label>
              <Input value={block.redirectUrl ?? ""} onChange={(e) => set({ redirectUrl: e.target.value } as any)} />
            </div>
          )}
          <div className="space-y-1">
            <Label className="text-xs">Imagem (URL)</Label>
            <Input value={block.imageUrl ?? ""} onChange={(e) => set({ imageUrl: e.target.value } as any)} />
          </div>
        </>
      )}

      {block.kind === "calendar" && (
        <>
          <div className="space-y-1">
            <Label className="text-xs">Título</Label>
            <Input value={block.title} onChange={(e) => set({ title: e.target.value } as any)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Agenda</Label>
            <Select
              value={block.calendarSlug ?? ""}
              onChange={(v) => set({ calendarSlug: v || null } as any)}
              options={[{ value: "", label: "Agenda padrão do formulário" }, ...calendars.map((c) => ({ value: c.slug, label: c.name }))]}
            />
          </div>
        </>
      )}

      {block.kind === "end" && (
        <>
          <div className="space-y-1">
            <Label className="text-xs">Título</Label>
            <Input value={block.title} onChange={(e) => set({ title: e.target.value } as any)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Texto</Label>
            <Textarea rows={3} value={block.text ?? ""} onChange={(e) => set({ text: e.target.value } as any)} />
          </div>
        </>
      )}

      {block.kind === "integration" && (
        <>
          <div className="space-y-1">
            <Label className="text-xs">Nome</Label>
            <Input value={block.name} onChange={(e) => set({ name: e.target.value } as any)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Ação</Label>
            <Select
              value={block.action}
              onChange={(v) => set({ action: v } as any)}
              options={[
                { value: "webhook", label: "Enviar webhook" },
                { value: "crm", label: "Atualizar lead no CRM" },
                { value: "whatsapp", label: "Notificar no WhatsApp" },
              ]}
            />
          </div>
        </>
      )}

      {/* Configurações comuns */}
      <div className="space-y-3 border-t pt-3">
        <div className="space-y-1">
          <Label className="text-xs">Tag automática</Label>
          <Input value={block.tag ?? ""} placeholder="ex.: sem_orcamento" onChange={(e) => set({ tag: e.target.value || null })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Classificar lead como</Label>
          <Select
            value={block.classification ?? ""}
            onChange={(v) => set({ classification: v || null })}
            options={[{ value: "", label: "Não classificar" }, ...CLASSIFICATIONS.map((c) => ({ value: c, label: c }))]}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Exibir calendário neste caminho</Label>
          <Select
            value={block.showCalendar === null || block.showCalendar === undefined ? "inherit" : block.showCalendar ? "on" : "off"}
            onChange={(v) => set({ showCalendar: v === "inherit" ? null : v === "on" })}
            options={[
              { value: "inherit", label: "Herdar do fluxo" },
              { value: "on", label: "ON — liberar calendário" },
              { value: "off", label: "OFF — não exibir" },
            ]}
          />
          <p className="text-[11px] text-muted-foreground">
            {block.showCalendar === true
              ? "Calendário será exibido após esta etapa."
              : block.showCalendar === false
                ? "Calendário não será exibido neste caminho."
                : "Segue a configuração geral do fluxo."}
          </p>
        </div>
        {block.kind !== "condition" && block.kind !== "end" && (
          <div className="space-y-1">
            <Label className="text-xs">Próximo bloco</Label>
            <Select value={(block.next as string) ?? ""} onChange={(v) => set({ next: v || null })} options={targets} />
          </div>
        )}
      </div>
    </div>
  );
}
