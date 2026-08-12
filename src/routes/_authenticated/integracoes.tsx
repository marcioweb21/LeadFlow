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
