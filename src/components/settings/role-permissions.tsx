import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { getRoleAccessMatrix, setRoleModuleAccess } from "@/lib/access.functions";

const ROLE_LABEL: Record<string, string> = {
  admin: "Administrador",
  ceo: "CEO",
  manager: "Gestor",
  closer: "Closer",
  sdr: "SDR",
  viewer: "Visualizador",
};

/**
 * Matriz papel × área. Administradores definem aqui o que cada papel enxerga.
 * O bloqueio real acontece no servidor; esta tela só reflete a configuração.
 */
export function RolePermissionsCard() {
  const queryClient = useQueryClient();
  const setAccess = useServerFn(setRoleModuleAccess);

  const { data, isLoading } = useQuery({
    queryKey: ["role-access-matrix"],
    queryFn: () => getRoleAccessMatrix(),
  });

  const mutation = useMutation({
    mutationFn: (vars: { role: string; module: string; enabled: boolean }) =>
      setAccess({ data: vars as never }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["role-access-matrix"] });
      queryClient.invalidateQueries({ queryKey: ["my-access"] });
      toast.success("Permissões atualizadas");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (isLoading || !data) {
    return <div className="text-sm text-muted-foreground">Carregando permissões…</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Permissões por papel</CardTitle>
        <CardDescription>
          Escolha quais áreas cada papel pode abrir. Ex.: o SDR fica só no comercial, sem gestão nem financeiro.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {data.matrix.map((row) => (
          <div key={row.role} className="space-y-3 rounded-lg border border-border p-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{ROLE_LABEL[row.role] ?? row.role}</span>
              {row.full && <Badge variant="secondary">Acesso total</Badge>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {data.modules.map((mod) => (
                <label
                  key={mod.key}
                  className="flex items-center justify-between gap-3 rounded-md bg-muted/50 px-3 py-2 text-sm"
                >
                  <span className="text-muted-foreground">{mod.label}</span>
                  <Switch
                    checked={row.modules.includes(mod.key)}
                    disabled={row.full || mutation.isPending}
                    onCheckedChange={(checked) =>
                      mutation.mutate({ role: row.role, module: mod.key, enabled: checked })
                    }
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
