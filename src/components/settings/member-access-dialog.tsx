import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

export type MemberAccess = {
  locked: boolean;
  roleModules: string[];
  overrides: Record<string, boolean>;
  modules: string[];
};

/**
 * Liga/desliga cada área (aba do menu) para uma pessoa específica.
 * Ligado/desligado diferente do papel vira uma exceção individual; "Seguir o
 * papel" remove todas as exceções. O bloqueio é aplicado no servidor e no banco.
 */
export function MemberAccessDialog({
  open,
  onOpenChange,
  name,
  roleLabel,
  modules,
  access,
  busy,
  onToggle,
  onReset,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  roleLabel: string;
  modules: { key: string; label: string }[];
  access: MemberAccess | null;
  busy: boolean;
  onToggle: (module: string, enabled: boolean | null) => void;
  onReset: () => void;
}) {
  const hasOverrides = access ? Object.keys(access.overrides).length > 0 : false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Acessos de {name}</DialogTitle>
          <DialogDescription>
            Papel: <strong>{roleLabel}</strong>. Desligue uma área para esconder a aba do menu e bloquear o acesso
            dessa pessoa a ela.
          </DialogDescription>
        </DialogHeader>

        {!access ? null : access.locked ? (
          <p className="rounded-md bg-muted/60 p-3 text-sm text-muted-foreground">
            Donos e administradores do workspace sempre têm acesso a tudo. Para limitar esta pessoa, mude o papel
            dela para outro (ex.: Gestor ou SDR).
          </p>
        ) : (
          <div className="space-y-2">
            {modules.map((mod) => {
              const enabled = access.modules.includes(mod.key);
              const override = access.overrides[mod.key];
              const fromRole = access.roleModules.includes(mod.key);
              return (
                <label
                  key={mod.key}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block">{mod.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {override === undefined
                        ? `Segue o papel (${fromRole ? "liberado" : "bloqueado"})`
                        : override
                          ? "Liberado só para esta pessoa"
                          : "Bloqueado só para esta pessoa"}
                    </span>
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    {override !== undefined && <Badge variant="secondary">Exceção</Badge>}
                    <Switch
                      checked={enabled}
                      disabled={busy}
                      onCheckedChange={(checked) =>
                        // Voltar ao mesmo valor do papel remove a exceção em vez de gravá-la.
                        onToggle(mod.key, checked === fromRole ? null : checked)
                      }
                    />
                  </div>
                </label>
              );
            })}
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          {access && !access.locked ? (
            <Button variant="ghost" disabled={!hasOverrides || busy} onClick={onReset}>
              Seguir só o papel
            </Button>
          ) : (
            <span />
          )}
          <Button onClick={() => onOpenChange(false)}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
