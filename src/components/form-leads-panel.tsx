import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Trash2, X } from "lucide-react";
import { deleteLeads, getFormLeadDetail, listFormLeads } from "@/lib/form-analytics.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const fmt = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

const EVENT_LABEL: Record<string, string> = {
  FormView: "Visualizou o formulário",
  FormStart: "Começou a preencher",
  FormStepView: "Viu a etapa",
  FormStepComplete: "Concluiu a etapa",
  CTA_Click: "Clicou no botão",
  FormSubmit: "Enviou o formulário",
};

export function FormLeadsPanel({ formId }: { formId: string }) {
  const queryClient = useQueryClient();
  const fetchLeads = useServerFn(listFormLeads);
  const remove = useServerFn(deleteLeads);

  const [search, setSearch] = useState("");
  const [days, setDays] = useState("30");
  const [source, setSource] = useState("");
  const [medium, setMedium] = useState("");
  const [campaign, setCampaign] = useState("");
  const [segment, setSegment] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [openLead, setOpenLead] = useState<string | null>(null);

  const from = useMemo(() => (days === "all" ? undefined : new Date(Date.now() - Number(days) * 86400000).toISOString()), [days]);

  const { data: leads, isLoading } = useQuery({
    queryKey: ["form-leads", formId, from, search, source, medium, campaign, segment, status],
    queryFn: () =>
      fetchLeads({
        data: {
          formId,
          ...(from ? { from } : {}),
          ...(search ? { search } : {}),
          ...(source ? { source } : {}),
          ...(medium ? { medium } : {}),
          ...(campaign ? { campaign } : {}),
          ...(segment ? { segment } : {}),
          ...(status ? { status } : {}),
        },
      }),
  });

  const rows = leads ?? [];
  const allSelected = rows.length > 0 && selected.length === rows.length;

  const deleteMutation = useMutation({
    mutationFn: (ids: string[]) => remove({ data: { ids } }),
    onSuccess: (res) => {
      toast.success(`${res.deleted} lead(s) excluído(s)`);
      setSelected([]);
      setOpenLead(null);
      queryClient.invalidateQueries({ queryKey: ["form-leads"] });
      queryClient.invalidateQueries({ queryKey: ["form-analytics"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const confirmDelete = (ids: string[]) => {
    const message =
      ids.length > 1
        ? `Tem certeza que deseja excluir ${ids.length} leads? Essa ação não poderá ser desfeita.`
        : "Tem certeza que deseja excluir este lead? Essa ação não poderá ser desfeita.";
    if (window.confirm(message)) deleteMutation.mutate(ids);
  };

  const unique = (key: string) => [...new Set(rows.map((r: any) => r[key]).filter(Boolean))] as string[];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input className="w-56" placeholder="Buscar nome, e-mail ou WhatsApp" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select value={days} onChange={setDays} options={[["7", "7 dias"], ["30", "30 dias"], ["90", "90 dias"], ["all", "Todos"]]} />
        <Select value={segment} onChange={setSegment} placeholder="Segmento" options={unique("segment").map((v) => [v, v])} />
        <Select value={campaign} onChange={setCampaign} placeholder="Campanha" options={unique("utm_campaign").map((v) => [v, v])} />
        <Select value={source} onChange={setSource} placeholder="Source" options={unique("utm_source").map((v) => [v, v])} />
        <Select value={medium} onChange={setMedium} placeholder="Medium" options={unique("utm_medium").map((v) => [v, v])} />
        <Select value={status} onChange={setStatus} placeholder="Status" options={[["open", "Aberto"], ["won", "Ganho"], ["lost", "Perdido"]]} />
        {selected.length > 0 && (
          <Button size="sm" variant="destructive" onClick={() => confirmDelete(selected)} disabled={deleteMutation.isPending}>
            <Trash2 className="mr-1.5 h-4 w-4" /> Excluir {selected.length}
          </Button>
        )}
      </div>

      <div className="card-soft overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="p-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(e) => setSelected(e.target.checked ? rows.map((r: any) => r.id) : [])}
                />
              </th>
              <th className="p-3">Nome</th>
              <th className="p-3">WhatsApp</th>
              <th className="p-3">E-mail</th>
              <th className="p-3">Data</th>
              <th className="p-3">Status</th>
              <th className="p-3">Segmento</th>
              <th className="p-3">Source</th>
              <th className="p-3">Medium</th>
              <th className="p-3">Campanha</th>
              <th className="p-3">Content</th>
              <th className="p-3">Term</th>
              <th className="p-3">FBCLID</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={14} className="p-4 text-xs text-muted-foreground">Carregando…</td></tr>}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={14} className="p-4 text-xs text-muted-foreground">Nenhum lead capturado com esses filtros.</td></tr>
            )}
            {rows.map((lead: any) => (
              <tr key={lead.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(lead.id)}
                    onChange={(e) => setSelected((s) => (e.target.checked ? [...s, lead.id] : s.filter((x) => x !== lead.id)))}
                  />
                </td>
                <td className="cursor-pointer p-3 font-medium" onClick={() => setOpenLead(lead.id)}>{lead.name}</td>
                <td className="p-3">{lead.whatsapp ?? "—"}</td>
                <td className="p-3">{lead.email ?? "—"}</td>
                <td className="p-3 whitespace-nowrap">{fmt(lead.created_at)}</td>
                <td className="p-3">{lead.status}</td>
                <td className="p-3">{lead.segment ?? "—"}</td>
                <td className="p-3">{lead.utm_source ?? "—"}</td>
                <td className="p-3">{lead.utm_medium ?? "—"}</td>
                <td className="p-3">{lead.utm_campaign ?? "—"}</td>
                <td className="p-3">{lead.utm_content ?? "—"}</td>
                <td className="p-3">{lead.utm_term ?? "—"}</td>
                <td className="max-w-24 truncate p-3" title={lead.fbclid ?? ""}>{lead.fbclid ?? "—"}</td>
                <td className="p-3">
                  <Button size="sm" variant="ghost" onClick={() => confirmDelete([lead.id])}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {openLead && <LeadDetail leadId={openLead} onClose={() => setOpenLead(null)} onDelete={() => confirmDelete([openLead])} />}
    </div>
  );
}

function Select({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  placeholder?: string;
}) {
  return (
    <select
      className="h-9 rounded-md border border-input bg-background px-2 text-sm"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  );
}

function LeadDetail({ leadId, onClose, onDelete }: { leadId: string; onClose: () => void; onDelete: () => void }) {
  const fetchDetail = useServerFn(getFormLeadDetail);
  const { data, isLoading } = useQuery({ queryKey: ["form-lead-detail", leadId], queryFn: () => fetchDetail({ data: { leadId } }) });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-background p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{data?.lead.name ?? "Lead"}</h2>
            {data?.lead.created_at && <p className="text-xs text-muted-foreground">Capturado em {fmt(data.lead.created_at)}</p>}
          </div>
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={onDelete}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            <Button size="sm" variant="ghost" onClick={onClose}><X className="h-4 w-4" /></Button>
          </div>
        </div>

        {isLoading || !data ? (
          <p className="mt-6 text-sm text-muted-foreground">Carregando…</p>
        ) : (
          <div className="mt-6 space-y-6">
            <Section title="Dados pessoais">
              <Field label="Nome" value={data.lead.name} />
              <Field label="WhatsApp" value={data.lead.whatsapp} />
              <Field label="E-mail" value={data.lead.email} />
              <Field label="Empresa" value={data.lead.company} />
              <Field label="Instagram" value={data.lead.instagram} />
              <Field label="Segmento" value={data.lead.segment} />
              <Field label="Score" value={`${data.lead.score ?? 0} — ${data.lead.classification ?? "—"}`} />
            </Section>

            <Section title="Origem">
              <Field label="UTM Source" value={data.lead.utm_source} />
              <Field label="UTM Medium" value={data.lead.utm_medium} />
              <Field label="UTM Campaign" value={data.lead.utm_campaign} />
              <Field label="UTM Content" value={data.lead.utm_content} />
              <Field label="UTM Term" value={data.lead.utm_term} />
              <Field label="FBCLID" value={data.lead.fbclid} />
              <Field label="Landing page" value={data.lead.landing_page} />
              <Field label="Referrer" value={data.lead.referrer} />
              <Field label="Primeira origem" value={data.lead.first_touch_utm_source} />
            </Section>

            <div>
              <h3 className="text-sm font-semibold">Respostas</h3>
              {data.submissions.length === 0 && <p className="mt-2 text-xs text-muted-foreground">Sem respostas registradas.</p>}
              {data.submissions.map((sub: any) => (
                <div key={sub.id} className="mt-3 space-y-2 rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">{fmt(sub.created_at)} · score {sub.score} · {sub.classification ?? "—"}</p>
                  {(Array.isArray(sub.answers) ? sub.answers : []).map((a: any, i: number) => (
                    <div key={i} className="text-sm">
                      <p className="text-xs font-medium text-muted-foreground">{a.label}</p>
                      <p>{Array.isArray(a.value) ? a.value.join(", ") : String(a.value ?? "—")}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div>
              <h3 className="text-sm font-semibold">Jornada</h3>
              <ol className="mt-3 space-y-2 border-l border-border pl-4">
                {data.journey.length === 0 && <p className="text-xs text-muted-foreground">Sem eventos registrados.</p>}
                {data.journey.map((e: any, i: number) => (
                  <li key={i} className="relative text-sm">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                    <p className={cn("font-medium")}>
                      {EVENT_LABEL[e.event_name] ?? e.event_name}
                      {e.step_number ? ` ${e.step_number}${e.step_name ? ` — ${e.step_name}` : ""}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">{fmt(e.occurred_at)}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">{children}</dl>
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm" title={value ?? ""}>{value || "—"}</dd>
    </div>
  );
}
