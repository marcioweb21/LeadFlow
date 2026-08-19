import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Brain, RotateCcw } from "lucide-react";
import {
  getNotificationConfig,
  saveNotificationConfig,
  resetNotificationPrefs,
} from "@/lib/notifications.functions";
import {
  CATEGORY_LABEL,
  PRIORITY_META,
  typesFor,
  type NotifCategory,
  type NotifPriority,
  type NotifRole,
} from "@/lib/notifications/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

type Props = { userId?: string; memberName?: string };

type PrefRow = {
  notification_type: string;
  enabled: boolean;
  push_enabled: boolean;
  in_app_enabled: boolean;
  email_enabled: boolean;
  cooldown_minutes: number;
};

export function NotificationSettingsPanel({ userId, memberName }: Props) {
  const queryClient = useQueryClient();
  const get = useServerFn(getNotificationConfig);
  const save = useServerFn(saveNotificationConfig);
  const reset = useServerFn(resetNotificationPrefs);

  const { data } = useQuery({
    queryKey: ["notification-config", userId ?? "me"],
    queryFn: () => get({ data: userId ? { userId } : {} }),
  });

  const [form, setForm] = useState<Record<string, any> | null>(null);
  const [prefs, setPrefs] = useState<Record<string, PrefRow>>({});

  useEffect(() => {
    if (!data) return;
    setForm(data.settings as Record<string, any>);
    const map: Record<string, PrefRow> = {};
    for (const p of (data.prefs ?? []) as PrefRow[]) map[p.notification_type] = p;
    setPrefs(map);
  }, [data]);

  const role = (data?.role ?? "sdr") as NotifRole;
  const catalog = typesFor(role);

  const mutation = useMutation({
    mutationFn: (payload: any) => save({ data: { ...(userId ? { userId } : {}), ...payload } }),
    onSuccess: () => {
      toast.success("Preferências salvas");
      queryClient.invalidateQueries({ queryKey: ["notification-config"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetMutation = useMutation({
    mutationFn: () => reset({ data: userId ? { userId } : {} }),
    onSuccess: () => {
      toast.success("Modo Inteligente restaurado");
      queryClient.invalidateQueries({ queryKey: ["notification-config"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!form) return <p className="text-sm text-muted-foreground">Carregando preferências…</p>;

  const smart = !!form["smart_mode"];
  const setField = (key: string, value: unknown) => setForm((f) => ({ ...(f ?? {}), [key]: value }));

  const isEnabled = (type: string, smartDefault: boolean) => prefs[type]?.enabled ?? (smart ? smartDefault : false);

  const togglePref = (type: string, smartDefault: boolean) => {
    const current = isEnabled(type, smartDefault);
    setPrefs((p) => ({
      ...p,
      [type]: {
        notification_type: type,
        enabled: !current,
        push_enabled: p[type]?.push_enabled ?? true,
        in_app_enabled: p[type]?.in_app_enabled ?? true,
        email_enabled: p[type]?.email_enabled ?? false,
        cooldown_minutes: p[type]?.cooldown_minutes ?? 60,
      },
    }));
  };

  const persist = () =>
    mutation.mutate({
      settings: {
        smartMode: smart,
        inAppEnabled: !!form["in_app_enabled"],
        pushEnabled: !!form["push_enabled"],
        emailEnabled: !!form["email_enabled"],
        groupingEnabled: !!form["grouping_enabled"],
        maxPerHour: Number(form["max_per_hour"]) || 5,
        maxPerDay: Number(form["max_per_day"]) || 25,
        minGapMinutes: Number(form["min_gap_minutes"]) || 0,
        quietStart: String(form["quiet_start"]).slice(0, 5),
        quietEnd: String(form["quiet_end"]).slice(0, 5),
        allowCriticalOutsideHours: !!form["allow_critical_outside_hours"],
        dailyDigest: !!form["daily_digest"],
      },
      prefs: Object.values(prefs).map((p) => ({
        notificationType: p.notification_type,
        enabled: p.enabled,
        inAppEnabled: p.in_app_enabled,
        pushEnabled: p.push_enabled,
        emailEnabled: p.email_enabled,
        cooldownMinutes: p.cooldown_minutes,
      })),
    });

  const grouped = catalog.reduce<Record<string, typeof catalog>>((acc, item) => {
    (acc[item.category] ??= []).push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      <div className="card-soft space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">
              {memberName ? `${memberName} — notificações` : "Minhas notificações"}
            </p>
            <p className="text-xs text-muted-foreground">Função detectada: {role.toUpperCase()}</p>
          </div>
          <Button size="sm" variant="outline" className="gap-2" onClick={() => resetMutation.mutate()}>
            <RotateCcw className="h-3.5 w-3.5" /> Restaurar padrão
          </Button>
        </div>

        <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
          <div className="flex gap-3">
            <Brain className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <p className="text-sm font-medium">Modo Inteligente</p>
              <p className="text-xs text-muted-foreground">
                Seleciona automaticamente as notificações mais relevantes para a função.
              </p>
            </div>
          </div>
          <Switch checked={smart} onCheckedChange={(v) => setField("smart_mode", v)} />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <ToggleRow label="No CRM" value={!!form["in_app_enabled"]} onChange={(v) => setField("in_app_enabled", v)} />
          <ToggleRow label="Push" value={!!form["push_enabled"]} onChange={(v) => setField("push_enabled", v)} />
          <ToggleRow label="E-mail" value={!!form["email_enabled"]} onChange={(v) => setField("email_enabled", v)} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <ToggleRow
            label="Agrupar notificações semelhantes"
            value={!!form["grouping_enabled"]}
            onChange={(v) => setField("grouping_enabled", v)}
          />
          <ToggleRow label="Resumo diário" value={!!form["daily_digest"]} onChange={(v) => setField("daily_digest", v)} />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <NumberField label="Máx. por hora" value={form["max_per_hour"]} onChange={(v) => setField("max_per_hour", v)} />
          <NumberField label="Máx. por dia" value={form["max_per_day"]} onChange={(v) => setField("max_per_day", v)} />
          <NumberField
            label="Intervalo mínimo (min)"
            value={form["min_gap_minutes"]}
            onChange={(v) => setField("min_gap_minutes", v)}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Início</Label>
            <Input
              type="time"
              value={String(form["quiet_start"]).slice(0, 5)}
              onChange={(e) => setField("quiet_start", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Fim</Label>
            <Input
              type="time"
              value={String(form["quiet_end"]).slice(0, 5)}
              onChange={(e) => setField("quiet_end", e.target.value)}
            />
          </div>
          <ToggleRow
            label="Permitir alertas críticos fora do horário"
            value={!!form["allow_critical_outside_hours"]}
            onChange={(v) => setField("allow_critical_outside_hours", v)}
          />
        </div>
      </div>

      <div className="card-soft space-y-4 p-5">
        <p className="text-sm font-semibold">Tipos de notificação</p>
        {Object.entries(grouped).map(([category, list]) => (
          <div key={category} className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {CATEGORY_LABEL[category as NotifCategory]}
            </p>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {list.map((item) => {
                const smartDefault = item.smartRoles.includes(role);
                const meta = PRIORITY_META[item.priority as NotifPriority];
                return (
                  <li key={item.type} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={cn("h-2 w-2 rounded-full", meta.dot)} />
                        <p className="truncate text-sm font-medium">{item.label}</p>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{item.description}</p>
                    </div>
                    <Switch
                      checked={isEnabled(item.type, smartDefault)}
                      onCheckedChange={() => togglePref(item.type, smartDefault)}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <Button onClick={persist} disabled={mutation.isPending}>
        Salvar preferências
      </Button>
    </div>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
      <span className="text-sm">{label}</span>
      <Switch checked={value} onCheckedChange={onChange} />
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: unknown; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input type="number" min={0} value={Number(value ?? 0)} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}
