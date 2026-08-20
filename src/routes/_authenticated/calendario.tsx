import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/ui-bits";
import {
  listCalendars,
  createCalendar,
  updateCalendar,
  deleteCalendar,
  saveAvailability,
  saveReminderRules,
  addBlock,
  deleteBlock,
} from "@/lib/scheduling.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/calendario")({
  head: () => ({
    meta: [
      { title: "Calendário e disponibilidade — Operação Comercial" },
      { name: "description", content: "Configure agendas, horários de atendimento, buffers, bloqueios e lembretes automáticos das reuniões." },
      { property: "og:title", content: "Calendário e disponibilidade" },
      { property: "og:description", content: "Agendas com disponibilidade, buffers e lembretes automáticos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CalendarPage,
});

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function CalendarPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");

  const fetchCalendars = useServerFn(listCalendars);
  const create = useServerFn(createCalendar);
  const update = useServerFn(updateCalendar);
  const remove = useServerFn(deleteCalendar);
  const saveHours = useServerFn(saveAvailability);
  const saveRules = useServerFn(saveReminderRules);
  const createBlock = useServerFn(addBlock);
  const removeBlock = useServerFn(deleteBlock);

  const { data, isLoading } = useQuery({ queryKey: ["calendars"], queryFn: () => fetchCalendars() });
  const calendars = data ?? [];
  const current = useMemo(() => calendars.find((c: any) => c.id === selected) ?? calendars[0] ?? null, [calendars, selected]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["calendars"] });
  const run = (fn: () => Promise<unknown>, message: string) =>
    fn()
      .then(() => {
        invalidate();
        toast.success(message);
      })
      .catch((e: Error) => toast.error(e.message));

  const createMutation = useMutation({
    mutationFn: () => create({ data: { name: newName.trim(), durationMinutes: 45 } }),
    onSuccess: () => {
      setNewName("");
      invalidate();
      toast.success("Agenda criada");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleDay = (weekday: number) => {
    if (!current) return;
    const rows = current.availability.some((a: any) => a.weekday === weekday)
      ? current.availability.filter((a: any) => a.weekday !== weekday)
      : [...current.availability, { weekday, start_time: "09:00", end_time: "18:00" }];
    run(
      () =>
        saveHours({
          data: {
            calendarId: current.id,
            rows: rows.map((r: any) => ({ weekday: r.weekday, start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5) })),
          },
        }),
      "Disponibilidade atualizada",
    );
  };

  const setHour = (weekday: number, field: "start" | "end", value: string) => {
    if (!current) return;
    const rows = current.availability.map((r: any) => ({
      weekday: r.weekday,
      start: field === "start" && r.weekday === weekday ? value : r.start_time.slice(0, 5),
      end: field === "end" && r.weekday === weekday ? value : r.end_time.slice(0, 5),
    }));
    run(() => saveHours({ data: { calendarId: current.id, rows } }), "Horário salvo");
  };

  return (
    <AppShell title="Calendário" subtitle="Agendas, disponibilidade, bloqueios e lembretes">
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <div className="space-y-3">
            <div className="card-soft p-4">
              <Label htmlFor="new-cal" className="text-xs uppercase tracking-wide text-muted-foreground">Nova agenda</Label>
              <div className="mt-2 flex gap-2">
                <Input id="new-cal" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Diagnóstico 45min" />
                <Button size="icon" disabled={newName.trim().length < 2 || createMutation.isPending} onClick={() => createMutation.mutate()}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
            {calendars.map((cal: any) => (
              <button
                key={cal.id}
                onClick={() => setSelected(cal.id)}
                className={cn(
                  "w-full rounded-xl border p-3 text-left text-sm transition-colors",
                  current?.id === cal.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/60",
                )}
              >
                <p className="font-medium">{cal.name}</p>
                <p className="text-xs text-muted-foreground">
                  {cal.duration_minutes} min · {cal.is_active ? "ativa" : "pausada"}
                </p>
              </button>
            ))}
          </div>

          {!current ? (
            <EmptyState title="Nenhuma agenda criada" description="Crie a primeira agenda para começar a receber agendamentos." />
          ) : (
            <div className="space-y-6">
              <div className="card-soft space-y-4 p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-sm font-semibold">{current.name}</h2>
                  <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
                    Ativa
                    <Switch
                      checked={current.is_active}
                      onCheckedChange={(v) => run(() => update({ data: { id: current.id, patch: { is_active: v } } }), "Agenda atualizada")}
                    />
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/agenda/${current.slug}`);
                      toast.success("Link público copiado");
                    }}
                  >
                    <Copy className="mr-2 h-3.5 w-3.5" /> Link público
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    onClick={() => run(() => remove({ data: { id: current.id } }), "Agenda removida")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  {[
                    { key: "duration_minutes", label: "Duração (min)" },
                    { key: "buffer_minutes", label: "Buffer (min)" },
                    { key: "min_notice_minutes", label: "Antecedência (min)" },
                    { key: "daily_limit", label: "Limite/dia" },
                    { key: "window_days", label: "Janela liberada (dias)" },
                    { key: "max_window_days", label: "Janela máxima (dias)" },
                    { key: "expand_threshold", label: "Expandir acima de (% ocupação)" },
                    { key: "expand_step", label: "Passo de expansão (dias)" },
                  ].map((field) => (
                    <div key={field.key} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{field.label}</Label>
                      <Input
                        type="number"
                        defaultValue={current[field.key]}
                        onBlur={(e) =>
                          run(
                            () => update({ data: { id: current.id, patch: { [field.key]: Number(e.target.value) } as never } }),
                            "Configuração salva",
                          )
                        }
                      />
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                    <span>
                      Expansão automática da janela
                      <span className="block text-xs text-muted-foreground">Libera mais dias sozinho quando a agenda enche</span>
                    </span>
                    <Switch
                      checked={!!current.auto_expand}
                      onCheckedChange={(v) => run(() => update({ data: { id: current.id, patch: { auto_expand: v } } }), "Configuração salva")}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                    <span>
                      Permitir agendamento no mesmo dia
                      <span className="block text-xs text-muted-foreground">Respeitando a antecedência mínima</span>
                    </span>
                    <Switch
                      checked={!!current.allow_same_day}
                      onCheckedChange={(v) => run(() => update({ data: { id: current.id, patch: { allow_same_day: v } } }), "Configuração salva")}
                    />
                  </label>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Subtítulo da página pública</Label>
                  <Input
                    defaultValue={current.subtitle ?? ""}
                    placeholder="Ex: Diagnóstico gratuito de 30 minutos"
                    onBlur={(e) =>
                      run(() => update({ data: { id: current.id, patch: { subtitle: e.target.value || null } } }), "Configuração salva")
                    }
                  />
                </div>
              </div>

              <div className="card-soft p-5">
                <h3 className="text-sm font-semibold">Disponibilidade semanal</h3>
                <div className="mt-3 space-y-2">
                  {WEEKDAYS.map((label, weekday) => {
                    const row = current.availability.find((a: any) => a.weekday === weekday);
                    return (
                      <div key={label} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2">
                        <Switch checked={!!row} onCheckedChange={() => toggleDay(weekday)} />
                        <span className="w-10 text-sm font-medium">{label}</span>
                        {row ? (
                          <div className="flex items-center gap-2">
                            <Input
                              type="time"
                              className="w-32"
                              defaultValue={row.start_time.slice(0, 5)}
                              onBlur={(e) => setHour(weekday, "start", e.target.value)}
                            />
                            <span className="text-xs text-muted-foreground">até</span>
                            <Input
                              type="time"
                              className="w-32"
                              defaultValue={row.end_time.slice(0, 5)}
                              onBlur={(e) => setHour(weekday, "end", e.target.value)}
                            />
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Indisponível</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card-soft p-5">
                <h3 className="text-sm font-semibold">Lembretes automáticos</h3>
                <p className="text-xs text-muted-foreground">Cada lembrete vira uma tarefa para o SDR antes da reunião.</p>
                <div className="mt-3 space-y-2">
                  {[
                    { offset: 1440, label: "D-1 · confirmar presença" },
                    { offset: 180, label: "H-3 · lembrete" },
                    { offset: 30, label: "H-30 · lembrete final" },
                  ].map((preset) => {
                    const active = current.rules.some((r: any) => r.offset_minutes === preset.offset && r.is_active);
                    return (
                      <label key={preset.offset} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                        <Switch
                          checked={active}
                          onCheckedChange={(checked) => {
                            const offsets = new Set(current.rules.filter((r: any) => r.is_active).map((r: any) => r.offset_minutes));
                            if (checked) offsets.add(preset.offset);
                            else offsets.delete(preset.offset);
                            run(
                              () =>
                                saveRules({
                                  data: {
                                    calendarId: current.id,
                                    rules: [...offsets].map((offsetMinutes) => ({
                                      offsetMinutes: offsetMinutes as number,
                                      mode: "task" as const,
                                      message: `Lembrete ${offsetMinutes} min antes`,
                                    })),
                                  },
                                }),
                              "Lembretes atualizados",
                            );
                          }}
                        />
                        {preset.label}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="card-soft p-5">
                <h3 className="text-sm font-semibold">Bloqueios</h3>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Início</Label>
                    <Input type="datetime-local" value={blockStart} onChange={(e) => setBlockStart(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Fim</Label>
                    <Input type="datetime-local" value={blockEnd} onChange={(e) => setBlockEnd(e.target.value)} />
                  </div>
                  <Button
                    variant="secondary"
                    disabled={!blockStart || !blockEnd}
                    onClick={() =>
                      run(
                        () =>
                          createBlock({
                            data: {
                              calendarId: current.id,
                              startsAt: new Date(blockStart).toISOString(),
                              endsAt: new Date(blockEnd).toISOString(),
                            },
                          }),
                        "Bloqueio adicionado",
                      ).then(() => {
                        setBlockStart("");
                        setBlockEnd("");
                      })
                    }
                  >
                    Bloquear
                  </Button>
                </div>
                <div className="mt-3 space-y-2">
                  {current.blocks.length === 0 && <p className="text-xs text-muted-foreground">Nenhum bloqueio cadastrado.</p>}
                  {current.blocks.map((b: any) => (
                    <div key={b.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                      <span>
                        {new Date(b.starts_at).toLocaleString("pt-BR")} → {new Date(b.ends_at).toLocaleString("pt-BR")}
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => run(() => removeBlock({ data: { id: b.id } }), "Bloqueio removido")}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
