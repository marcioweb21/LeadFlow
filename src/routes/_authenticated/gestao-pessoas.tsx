import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { deletePerson, listPeople, upsertPerson } from "@/lib/management.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/gestao-pessoas")({
  head: () => ({
    meta: [
      { title: "Gestão de Pessoas — LeadFlow" },
      {
        name: "description",
        content: "Cadastro do time, departamentos, tipos de contratação e custo mensal por área da agência.",
      },
      { property: "og:title", content: "Gestão de Pessoas" },
      { property: "og:description", content: "Time, departamentos e custo de pessoal do workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PeoplePage,
});

const EMPLOYMENT = [
  { value: "clt", label: "CLT" },
  { value: "pj", label: "PJ" },
  { value: "freelancer", label: "Freelancer" },
  { value: "intern", label: "Estágio" },
  { value: "partner", label: "Sócio" },
] as const;

type Employment = (typeof EMPLOYMENT)[number]["value"];

function PeoplePage() {
  const list = useServerFn(listPeople);
  const { data, isLoading } = useQuery({ queryKey: ["people"], queryFn: () => list() });

  return (
    <AppShell
      title="Gestão de Pessoas"
      subtitle="Time do workspace, departamentos e custo mensal."
      actions={<PersonDialog />}
    >
      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Pessoas ativas" value={String(data?.totals.active ?? 0)} />
            <StatCard label="Inativas" value={String(data?.totals.inactive ?? 0)} />
            {data?.canSeeSalary && <StatCard label="Custo mensal" value={formatCurrency(data.totals.monthlyCost)} />}
          </section>

          {(data?.people.length ?? 0) === 0 ? (
            <EmptyState
              title="Nenhuma pessoa cadastrada"
              description="Adicione o time da agência para acompanhar headcount, departamentos e custo."
            />
          ) : (
            <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
              <div className="card-soft overflow-x-auto p-0">
                <table className="w-full text-sm">
                  <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Nome</th>
                      <th className="px-4 py-3">Cargo</th>
                      <th className="px-4 py-3">Departamento</th>
                      <th className="px-4 py-3">Contrato</th>
                      {data?.canSeeSalary && <th className="px-4 py-3">Custo</th>}
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data?.people.map((p) => (
                      <PersonRow key={p.id} person={p} showCost={!!data.canSeeSalary} />
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card-soft space-y-3 p-5">
                <p className="text-sm font-semibold">Por departamento</p>
                {data?.byDepartment.map((d) => (
                  <div key={d.department} className="flex items-center justify-between text-sm">
                    <span className="truncate">{d.department}</span>
                    <span className="text-muted-foreground">
                      {d.headcount} {data.canSeeSalary && `• ${formatCurrency(d.cost)}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}

type Person = {
  id: string;
  name: string;
  role: string | null;
  department: string | null;
  employment_type: string | null;
  status: string | null;
  monthlyCost: number | null;
};

function PersonRow({ person, showCost }: { person: Person; showCost: boolean }) {
  const queryClient = useQueryClient();
  const del = useServerFn(deletePerson);
  const remove = useMutation({
    mutationFn: () => del({ data: { id: person.id } }),
    onSuccess: () => {
      toast.success("Pessoa removida");
      queryClient.invalidateQueries({ queryKey: ["people"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <tr>
      <td className="px-4 py-3">
        <p className="font-medium">{person.name}</p>
        <p className="text-xs text-muted-foreground">{person.status === "active" ? "Ativo" : "Inativo"}</p>
      </td>
      <td className="px-4 py-3 text-muted-foreground">{person.role ?? "—"}</td>
      <td className="px-4 py-3 text-muted-foreground">{person.department ?? "—"}</td>
      <td className="px-4 py-3 text-muted-foreground">
        {EMPLOYMENT.find((e) => e.value === person.employment_type)?.label ?? "—"}
      </td>
      {showCost && <td className="px-4 py-3 tabular-nums">{formatCurrency(person.monthlyCost ?? 0)}</td>}
      <td className="px-4 py-3 text-right">
        <Button size="icon" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate()}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </td>
    </tr>
  );
}

function PersonDialog() {
  const queryClient = useQueryClient();
  const save = useServerFn(upsertPerson);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "",
    department: "",
    employment_type: "clt" as Employment,
    admission_date: "",
    salary: "",
  });

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          name: form.name,
          email: form.email,
          role: form.role,
          department: form.department,
          employment_type: form.employment_type,
          status: "active" as const,
          admission_date: form.admission_date,
          ...(form.salary ? { salary: Number(form.salary) } : {}),
        },
      }),
    onSuccess: () => {
      toast.success("Pessoa cadastrada");
      setOpen(false);
      setForm({ name: "", email: "", role: "", department: "", employment_type: "clt", admission_date: "", salary: "" });
      queryClient.invalidateQueries({ queryKey: ["people"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="h-4 w-4" /> Nova pessoa
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova pessoa</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
          <Field label="E-mail" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
          <Field label="Cargo" value={form.role} onChange={(v) => setForm({ ...form, role: v })} />
          <Field label="Departamento" value={form.department} onChange={(v) => setForm({ ...form, department: v })} />
          <div className="space-y-1.5">
            <Label>Contratação</Label>
            <Select
              value={form.employment_type}
              onValueChange={(v) => setForm({ ...form, employment_type: v as Employment })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EMPLOYMENT.map((e) => (
                  <SelectItem key={e.value} value={e.value}>
                    {e.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Admissão</Label>
            <Input
              type="date"
              value={form.admission_date}
              onChange={(e) => setForm({ ...form, admission_date: e.target.value })}
            />
          </div>
          <Field
            label="Salário mensal (opcional)"
            value={form.salary}
            onChange={(v) => setForm({ ...form, salary: v })}
          />
        </div>
        <Button disabled={form.name.trim().length < 2 || mutation.isPending} onClick={() => mutation.mutate()}>
          Salvar
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
