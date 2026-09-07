import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Bell, CheckCircle2, Loader2, Smartphone, Trash2, XCircle } from "lucide-react";
import {
  getNotificationSettings,
  getPushDiagnostics,
  listPushDevices,
  removePushDevice,
  sendTestNotification,
  updateNotificationPreference,
  updateNotificationSettings,
} from "@/lib/notifications.functions";
import { usePushNotifications } from "@/lib/notifications/use-push";
import {
  CATEGORY_LABEL,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_TYPES,
  type NotificationCategory,
} from "@/lib/notifications/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function NotificationSettingsCard() {
  const queryClient = useQueryClient();
  const push = usePushNotifications();

  const settingsFn = useServerFn(getNotificationSettings);
  const devicesFn = useServerFn(listPushDevices);
  const updateSettingsFn = useServerFn(updateNotificationSettings);
  const updatePrefFn = useServerFn(updateNotificationPreference);
  const removeDeviceFn = useServerFn(removePushDevice);
  const testFn = useServerFn(sendTestNotification);

  const diagnosticsFn = useServerFn(getPushDiagnostics);

  const { data, isLoading } = useQuery({ queryKey: ["notification-settings"], queryFn: () => settingsFn({}) });
  const { data: devices } = useQuery({ queryKey: ["push-devices"], queryFn: () => devicesFn({}) });
  const { data: diagnostics } = useQuery({ queryKey: ["push-diagnostics"], queryFn: () => diagnosticsFn({}) });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["notification-settings"] });
    void queryClient.invalidateQueries({ queryKey: ["push-devices"] });
    void queryClient.invalidateQueries({ queryKey: ["push-diagnostics"] });
  };

  const saveSettings = async (patch: Record<string, unknown>) => {
    try {
      await updateSettingsFn({ data: patch });
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar");
    }
  };

  const savePref = async (type: string, patch: { enabled?: boolean; inApp?: boolean; push?: boolean }) => {
    try {
      await updatePrefFn({ data: { type, ...patch } });
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar");
    }
  };

  if (isLoading) {
    return <div className="card-soft h-64 animate-pulse" />;
  }

  const settings = data?.settings ?? null;
  const prefs = new Map((data?.preferences ?? []).map((p) => [p.type, p]));
  const quiet = (value: string | null | undefined, fallback: string) => (value ? String(value).slice(0, 5) : fallback);

  return (
    <div className="space-y-6">
      <section className="card-soft p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Bell className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Notificações deste dispositivo</h2>
            <p className="text-xs text-muted-foreground">Receba avisos mesmo com o sistema fechado.</p>
          </div>
        </div>

        {!push.supported ? (
          <p className="text-sm text-muted-foreground">Este navegador não suporta notificações push.</p>
        ) : push.permission === "denied" ? (
          <p className="text-sm text-muted-foreground">
            As notificações estão bloqueadas nas permissões do navegador. Libere o acesso para este site e recarregue a
            página.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={push.busy}
              onClick={async () => {
                const result = await push.enable();
                if (result.ok) {
                  toast.success("Dispositivo ativado");
                  refresh();
                } else toast.error(result.reason ?? "Falha ao ativar");
              }}
            >
              {push.busy && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
              {push.subscribed ? "Reativar neste dispositivo" : "Ativar neste dispositivo"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                const result = await testFn({});
                if (result.sent > 0) toast.success("Notificação de teste enviada");
                else toast.error("Nenhum dispositivo ativo recebeu o teste");
              }}
            >
              Enviar teste
            </Button>
          </div>
        )}

        {(devices ?? []).length > 0 && (
          <ul className="mt-4 space-y-2">
            {(devices ?? []).map((device: any) => (
              <li key={device.id} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
                <Smartphone className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{device.device_label ?? "Dispositivo"}</p>
                  <p className="text-xs text-muted-foreground">
                    Adicionado em {new Date(device.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Remover dispositivo"
                  onClick={async () => {
                    await removeDeviceFn({ data: { id: device.id } });
                    refresh();
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {push.needsInstall && (
          <p className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            No iPhone, os avisos só chegam quando o Lead Flow está instalado na tela de início. Toque em Compartilhar →
            “Adicionar à Tela de Início”, abra pelo ícone e ative as notificações por lá.
          </p>
        )}
      </section>

      <section className="card-soft p-6">
        <h2 className="text-sm font-semibold">Diagnóstico das notificações</h2>
        <p className="text-xs text-muted-foreground">Confira o que já está pronto neste dispositivo.</p>
        <ul className="mt-4 space-y-2 text-sm">
          <CheckRow ok={push.supported} label="Navegador compatível" />
          <CheckRow
            ok={push.permission === "granted"}
            label="Permissão concedida"
            hint={push.permission === "denied" ? "Bloqueado nas permissões do navegador" : "Toque em Ativar neste dispositivo"}
          />
          <CheckRow ok={push.swReady} label="Serviço de avisos instalado" />
          <CheckRow ok={push.subscribed} label="Dispositivo registrado" />
          <CheckRow ok={Boolean(diagnostics?.vapidConfigured)} label="Servidor de envio configurado" />
          <CheckRow
            ok={(diagnostics?.deviceCount ?? 0) > 0}
            label={`Aparelhos ativos na sua conta: ${diagnostics?.deviceCount ?? 0}`}
          />
          <CheckRow
            ok={Boolean(diagnostics?.lastSentAt)}
            label={
              diagnostics?.lastSentAt
                ? `Último envio: ${new Date(diagnostics.lastSentAt).toLocaleString("pt-BR")}`
                : "Nenhum aviso enviado ainda"
            }
            hint="Use o botão Enviar teste acima"
          />
        </ul>
      </section>

      <section className="card-soft p-6">
        <h2 className="text-sm font-semibold">Preferências gerais</h2>
        <div className="mt-4 space-y-4">
          <ToggleRow
            label="Notificações no sistema"
            description="Mostrar avisos no sino do painel."
            checked={settings?.in_app_enabled ?? true}
            onChange={(v) => void saveSettings({ in_app_enabled: v })}
          />
          <ToggleRow
            label="Notificações push"
            description="Enviar para os dispositivos ativados."
            checked={settings?.push_enabled ?? true}
            onChange={(v) => void saveSettings({ push_enabled: v })}
          />
          <ToggleRow
            label="Agrupar avisos parecidos"
            description="Ex.: “5 novos leads” em vez de cinco avisos."
            checked={settings?.grouping_enabled ?? true}
            onChange={(v) => void saveSettings({ grouping_enabled: v })}
          />
          <ToggleRow
            label="Permitir urgentes no horário de silêncio"
            description="Avisos críticos ignoram o silêncio."
            checked={settings?.allow_critical_outside_hours ?? true}
            onChange={(v) => void saveSettings({ allow_critical_outside_hours: v })}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="quiet-start">Silêncio a partir de</Label>
              <Input
                id="quiet-start"
                type="time"
                defaultValue={quiet(settings?.quiet_start, "22:00")}
                onBlur={(e) => void saveSettings({ quiet_start: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quiet-end">Silêncio até</Label>
              <Input
                id="quiet-end"
                type="time"
                defaultValue={quiet(settings?.quiet_end, "07:00")}
                onBlur={(e) => void saveSettings({ quiet_end: e.target.value })}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="card-soft p-6">
        <h2 className="text-sm font-semibold">O que você quer receber</h2>
        <div className="mt-4 space-y-6">
          {NOTIFICATION_CATEGORIES.map((category: NotificationCategory) => {
            const types = NOTIFICATION_TYPES.filter((t) => t.category === category);
            if (types.length === 0) return null;
            return (
              <div key={category} className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {CATEGORY_LABEL[category]}
                </p>
                {types.map((type) => {
                  const pref = prefs.get(type.key);
                  return (
                    <ToggleRow
                      key={type.key}
                      label={type.label}
                      description={type.description}
                      checked={pref?.enabled ?? true}
                      onChange={(v) => void savePref(type.key, { enabled: v })}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function CheckRow({ ok, label, hint }: { ok: boolean; label: string; hint?: string }) {
  return (
    <li className="flex items-start gap-2">
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      ) : (
        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      )}
      <div className="min-w-0">
        <p className="text-sm">{label}</p>
        {!ok && hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
    </li>
  );
}
