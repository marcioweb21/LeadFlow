import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ListIcon } from "@/components/clients/list-icon";
import { LIST_COLORS, PIPELINE_ICONS, PIPELINE_TEMPLATES } from "@/lib/client-workspace";
import { cn } from "@/lib/utils";

export type ListFormValue = {
  name: string;
  description: string;
  icon: string;
  color: string;
  template: string;
};

const EMPTY: ListFormValue = { name: "", description: "", icon: "Layers", color: LIST_COLORS[0]!, template: "blank" };

/** Criação e edição de listas do espaço do cliente. */
export function ListDialog({
  open,
  onOpenChange,
  mode,
  initial,
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initial?: Partial<ListFormValue>;
  pending?: boolean;
  onSubmit: (value: ListFormValue) => void;
}) {
  const [form, setForm] = useState<ListFormValue>(EMPTY);

  useEffect(() => {
    if (open) setForm({ ...EMPTY, ...initial });
  }, [open, initial]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Nova lista" : "Editar lista"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Demandas, Criativos, Tráfego…"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Descrição (opcional)</Label>
            <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>

          <div className="space-y-1.5">
            <Label>Ícone</Label>
            <div className="flex flex-wrap gap-1.5">
              {PIPELINE_ICONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => setForm({ ...form, icon })}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg border transition hover:bg-muted",
                    form.icon === icon && "border-primary bg-primary/10",
                  )}
                >
                  <ListIcon name={icon} color={form.color} />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Cor</Label>
            <div className="flex flex-wrap gap-1.5">
              {LIST_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setForm({ ...form, color })}
                  style={{ backgroundColor: color }}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 border-transparent transition",
                    form.color === color && "ring-2 ring-foreground/40 ring-offset-2 ring-offset-background",
                  )}
                  aria-label={`Cor ${color}`}
                />
              ))}
            </div>
          </div>

          {mode === "create" && (
            <div className="space-y-1.5">
              <Label>Estrutura inicial de status</Label>
              <Select value={form.template} onValueChange={(v) => setForm({ ...form, template: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PIPELINE_TEMPLATES.map((t) => (
                    <SelectItem key={t.key} value={t.key}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {PIPELINE_TEMPLATES.find((t) => t.key === form.template)?.columns.join(" · ")}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!form.name.trim() || pending} onClick={() => onSubmit({ ...form, name: form.name.trim() })}>
            {mode === "create" ? "Criar lista" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
