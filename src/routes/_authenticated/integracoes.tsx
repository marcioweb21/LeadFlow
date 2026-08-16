import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, QrCode } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { listIntegrations, saveIntegration } from "@/lib/ops.functions";
import {
  connectWhatsapp,
  disconnectWhatsapp,
  getWhatsappConnection,
  getWhatsappQr,
  listWhatsappLogs,
  updateWhatsappSettings,
} from "@/lib/whatsapp.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";


export const Route = createFileRoute("/_authenticated/integracoes")({
  head: () => ({
    meta: [
      { title: "Integrações — Operação Comercial" },
      { name: "description", content: "Conecte Meta CAPI, Google Ads, TikTok e webhooks para enviar eventos de conversão do funil." },
      { property: "og:title", content: "Integrações" },
      { property: "og:description", content: "Envio server-side de eventos de conversão para as plataformas de mídia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IntegrationsPage,
});

const PROVIDERS = [
  { key: "meta", name: "Meta Conversions API", fields: [{ key: "pixel_id", label: "Pixel ID" }, { key: "access_token", label: "Access token" }] },
  { key: "google", name: "Google Ads", fields: [{ key: "conversion_id", label: "Conversion ID" }, { key: "conversion_label", label: "Conversion label" }] },
  { key: "tiktok", name: "TikTok Events API", fields: [{ key: "pixel_code", label: "Pixel code" }, { key: "access_token", label: "Access token" }] },
  { key: "webhook", name: "Webhook genérico", fields: [{ key: "url", label: "URL de destino" }] },
] as const;

function IntegrationsPage() {
  const queryClient = useQueryClient();
  const fetchIntegrations = useServerFn(listIntegrations);
  const save = useServerFn(saveIntegration);
  const { data, isLoading } = useQuery({ queryKey: ["integrations"], queryFn: () => fetchIntegrations() });
  const [draft, setDraft] = useState<Record<string, Record<string, string>>>({});

  const configOf = (provider: string) => {
    const stored = ((data ?? []).find((i: any) => i.provider === provider)?.config ?? {}) as Record<string, string>;
    return { ...stored, ...(draft[provider] ?? {}) };
  };
  const activeOf = (provider: string) => Boolean((data ?? []).find((i: any) => i.provider === provider)?.is_active);

  const persist = (provider: string, config: Record<string, string>, isActive: boolean) =>
    save({ data: { provider: provider as "meta", config, isActive } })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["integrations"] });
        toast.success("Integração salva");
      })
      .catch((e: Error) => toast.error(e.message));

  return (
    <AppShell title="Integrações" subtitle="Eventos de conversão server-side e webhooks">
      <WhatsappCard />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {PROVIDERS.map((provider) => {
            const config = configOf(provider.key);
            return (
              <div key={provider.key} className="card-soft space-y-3 p-5">
                <div className="flex items-center gap-3">
                  <h2 className="text-sm font-semibold">{provider.name}</h2>
                  <Switch
                    className="ml-auto"
                    checked={activeOf(provider.key)}
                    onCheckedChange={(v) => persist(provider.key, config, v)}
                  />
                </div>
                {provider.fields.map((field) => (
                  <div key={field.key} className="space-y-1">
                    <Label className="text-xs text-muted-foreground">{field.label}</Label>
                    <Input
                      value={config[field.key] ?? ""}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [provider.key]: { ...config, [field.key]: e.target.value } }))
                      }
                      placeholder="—"
                    />
                  </div>
                ))}
                <Button variant="secondary" size="sm" onClick={() => persist(provider.key, config, activeOf(provider.key))}>
                  Salvar credenciais
                </Button>
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Os eventos Lead, Schedule, MeetingHeld e Purchase são registrados automaticamente pelo funil e enviados para as
        plataformas ativas, com deduplicação por identificador de evento.
      </p>
    </AppShell>
  );
}

function WhatsappCard() {
  const queryClient = useQueryClient();
  const fetchConnection = useServerFn(getWhatsappConnection);
  const connect = useServerFn(connectWhatsapp);
  const fetchQr = useServerFn(getWhatsappQr);
  const disconnect = useServerFn(disconnectWhatsapp);
  const updateSettings = useServerFn(updateWhatsappSettings);
  const fetchLogs = useServerFn(listWhatsappLogs);

  const [qrOpen, setQrOpen] = useState(false);

  const { data: connection, isLoading } = useQuery({
    queryKey: ["wa-connection"],
    queryFn: () => fetchConnection(),
    staleTime: 5 * 60_000,
    // Só acompanha o status em tempo real enquanto o QR está aberto.
    refetchInterval: qrOpen ? 30000 : false,
  });
  const { data: logs } = useQuery({ queryKey: ["wa-logs"], queryFn: () => fetchLogs() });

  const [provider, setProvider] = useState<"wame" | "z-api">("wame");
  const [baseUrl, setBaseUrl] = useState("https://us.api-wa.me");
  const [instanceId, setInstanceId] = useState("");
  const [token, setToken] = useState("");
  const [clientToken, setClientToken] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [followUp, setFollowUp] = useState<number | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["wa-connection"] });

  useEffect(() => {
    if (!qrOpen) return;
    let stop = false;
    let running = false;
    let notified = false;
    const tick = async () => {
      if (running) return; // evita chamadas sobrepostas
      running = true;
      try {
        const res = await fetchQr();
        if (stop) return;
        setQr(res.image ?? null);
        notified = false;
        if (res.connected) {
          setQrOpen(false);
          toast.success("WhatsApp conectado");
          invalidate();
        }
      } catch (e) {
        if (!stop && !notified) {
          notified = true; // um aviso por falha contínua, sem spam a cada ciclo
          toast.error((e as Error).message);
        }
      } finally {
        running = false;
      }
    };
    tick();
    const id = setInterval(tick, 8000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [qrOpen]);

  const doConnect = async () => {
    setBusy(true);
    try {
      await connect({
        data:
          provider === "wame"
            ? { provider: "wame", instanceId: instanceId.trim(), token: instanceId.trim(), baseUrl: baseUrl.trim() || undefined }
            : { provider: "z-api", instanceId: instanceId.trim(), token: token.trim(), clientToken: clientToken.trim() || undefined },
      });
      invalidate();
      setQrOpen(true);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const connected = connection?.status === "connected";

  return (
    <div className="card-soft mb-4 space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-semibold">WhatsApp {provider === "wame" ? "(WAME API)" : "(Z-API)"}</h2>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
            connected ? "bg-green-500/15 text-green-600" : connection ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground"
          }`}
        >
          {isLoading ? "Verificando…" : connected ? "Conectado" : connection ? "Desconectado" : "Não configurado"}
        </span>
        {connected && connection?.phone_number && (
          <span className="text-xs text-muted-foreground">{connection.phone_number}</span>
        )}
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setQrOpen(true)} disabled={!connection}>
            <QrCode className="mr-2 h-4 w-4" /> {connected ? "Reconectar" : "Ler QR Code"}
          </Button>
          {connection && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => disconnect().then(() => { toast.success("Desconectado"); invalidate(); })}
            >
              Desconectar
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["wame", "z-api"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setProvider(p)}
            className={`rounded-full border px-3 py-1 text-xs transition-colors ${
              provider === p ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"
            }`}
          >
            {p === "wame" ? "WAME API" : "Z-API (legado)"}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{provider === "wame" ? "Chave da instância (key)" : "Instance ID"}</Label>
          <Input value={instanceId} onChange={(e) => setInstanceId(e.target.value)} placeholder="3F78ABDF…" />
        </div>
        {provider === "wame" ? (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Servidor</Label>
            <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://us.api-wa.me" />
          </div>
        ) : (
          <>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Token da instância</Label>
              <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="5CD58148…" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Client-Token (opcional)</Label>
              <Input value={clientToken} onChange={(e) => setClientToken(e.target.value)} placeholder="—" />
            </div>
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        A chave fica guardada apenas no backend — nunca é enviada ao navegador. Os webhooks são registrados automaticamente
        no formato Meta Cloud API.
      </p>
      <Button
        size="sm"
        disabled={busy || instanceId.trim().length < 5 || (provider === "z-api" && token.trim().length < 5)}
        onClick={doConnect}
      >
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar e conectar
      </Button>

      {connection && (
        <div className="flex flex-wrap items-end gap-3 border-t border-border pt-3">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Alerta de “sem resposta” após (horas)</Label>
            <Input
              type="number"
              min={1}
              className="w-32"
              value={followUp ?? connection.follow_up_hours ?? 24}
              onChange={(e) => setFollowUp(Number(e.target.value))}
            />
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              updateSettings({ data: { followUpHours: followUp ?? connection.follow_up_hours ?? 24 } })
                .then(() => { toast.success("Configuração salva"); invalidate(); })
                .catch((e: Error) => toast.error(e.message))
            }
          >
            Salvar
          </Button>
          <p className="text-xs text-muted-foreground">
            Última sincronização: {connection.last_sync_at ? new Date(connection.last_sync_at).toLocaleString("pt-BR") : "—"}
          </p>
        </div>
      )}

      {(logs ?? []).length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground">Log de integração</summary>
          <ul className="mt-2 space-y-1">
            {(logs ?? []).slice(0, 20).map((l: any) => (
              <li key={l.id} className="flex gap-2 text-muted-foreground">
                <span>{new Date(l.created_at).toLocaleString("pt-BR")}</span>
                <span className="font-medium">{l.event_type}</span>
                <span className="truncate">{l.message ?? ""}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conectar WhatsApp</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3 py-2">
            {qr ? (
              <img src={qr} alt="QR Code do WhatsApp" className="h-64 w-64 rounded-lg border border-border bg-white p-2" />
            ) : (
              <div className="flex h-64 w-64 items-center justify-center rounded-lg border border-dashed border-border">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            )}
            <p className="text-center text-xs text-muted-foreground">
              Abra o WhatsApp no celular → Aparelhos conectados → Conectar aparelho e aponte para o código. Ele é atualizado
              automaticamente.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
