import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Package, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listProducts, saveProduct, deleteProduct, type ProductRow } from "@/lib/products.functions";

export const Route = createFileRoute("/_authenticated/produtos")({
  head: () => ({
    meta: [
      { title: "Produtos e Serviços — Lead Flow" },
      {
        name: "description",
        content: "Cadastre produtos e serviços do seu negócio para usar em propostas, contratos, vendas e financeiro.",
      },
      { property: "og:title", content: "Produtos e Serviços — Lead Flow" },
      { property: "og:description", content: "Catálogo de produtos e serviços do seu negócio no Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProductsPage,
});

const EMPTY = {
  name: "",
  kind: "service" as "product" | "service",
  category: "",
  code: "",
  price: "",
  cost: "",
  description: "",
  imageUrl: "",
  active: true,
};

function money(value: number | null) {
  if (value == null) return "—";
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function ProductsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [form, setForm] = useState({ ...EMPTY });

  const fetchProducts = useServerFn(listProducts);
  const save = useServerFn(saveProduct);
  const remove = useServerFn(deleteProduct);

  const { data, isLoading } = useQuery({ queryKey: ["products"], queryFn: () => fetchProducts() });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = data ?? [];
    if (!term) return list;
    return list.filter((p) =>
      [p.name, p.category, p.code].filter(Boolean).some((v) => String(v).toLowerCase().includes(term)),
    );
  }, [data, search]);

  const saveMutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          ...(editing ? { id: editing.id } : {}),
          name: form.name,
          kind: form.kind,
          category: form.category,
          code: form.code,
          price: form.price === "" ? null : Number(form.price),
          cost: form.cost === "" ? null : Number(form.cost),
          description: form.description,
          imageUrl: form.imageUrl,
          active: form.active,
        },
      }),
    onSuccess: async () => {
      setOpen(false);
      setEditing(null);
      setForm({ ...EMPTY });
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Cadastro salvo");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Item excluído");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY });
    setOpen(true);
  };

  const openEdit = (p: ProductRow) => {
    setEditing(p);
    setForm({
      name: p.name,
      kind: p.kind,
      category: p.category ?? "",
      code: p.code ?? "",
      price: p.price == null ? "" : String(p.price),
      cost: p.cost == null ? "" : String(p.cost),
      description: p.description ?? "",
      imageUrl: p.imageUrl ?? "",
      active: p.active,
    });
    setOpen(true);
  };

  return (
    <AppShell
      title="Produtos e Serviços"
      subtitle="Catálogo do seu negócio, disponível para propostas, contratos, vendas e financeiro"
      actions={
        <Button onClick={openNew}>
          <Plus className="mr-2 h-4 w-4" />
          Novo item
        </Button>
      }
    >
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar por nome, categoria ou código"
        className="mb-4 max-w-md"
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center">
          <Package className="h-6 w-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Nenhum produto ou serviço cadastrado ainda.</p>
          <Button variant="outline" onClick={openNew}>
            Cadastrar o primeiro
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Preço</th>
                <th className="px-4 py-3">Custo</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="cursor-pointer px-4 py-3 font-medium" onClick={() => openEdit(p)}>
                    {p.name}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{p.kind === "product" ? "Produto" : "Serviço"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{p.category ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{p.code ?? "—"}</td>
                  <td className="px-4 py-3">{money(p.price)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{money(p.cost)}</td>
                  <td className="px-4 py-3">{p.active ? "Ativo" : "Inativo"}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => removeMutation.mutate(p.id)}
                      aria-label={`Excluir ${p.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar item" : "Novo produto ou serviço"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label>Nome</Label>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select
                value={form.kind}
                onValueChange={(v) => setForm((f) => ({ ...f, kind: v as "product" | "service" }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="service">Serviço</SelectItem>
                  <SelectItem value="product">Produto</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Input value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Código</Label>
              <Input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Preço</Label>
              <Input
                type="number"
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Custo</Label>
              <Input
                type="number"
                value={form.cost}
                onChange={(e) => setForm((f) => ({ ...f, cost: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Imagem (URL)</Label>
              <Input value={form.imageUrl} onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Descrição</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="flex items-center gap-3 sm:col-span-2">
              <Switch checked={form.active} onCheckedChange={(v) => setForm((f) => ({ ...f, active: v }))} />
              <span className="text-sm">Item ativo</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button disabled={form.name.trim().length < 2 || saveMutation.isPending} onClick={() => saveMutation.mutate()}>
              {saveMutation.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
