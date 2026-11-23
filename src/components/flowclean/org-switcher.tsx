import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Building2, Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { fcListMyOrganizations, fcSwitchOrganization } from "@/lib/flowclean.functions";
import { FC_ROLE_LABEL } from "@/lib/flowclean/shared";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export const fcOrgsQuery = {
  queryKey: ["fc", "my-orgs"],
  queryFn: () => fcListMyOrganizations(),
  staleTime: 60 * 1000,
};

function useSwitchOrg() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (org: { orgId: string; name: string }) =>
      fcSwitchOrganization({ data: { orgId: org.orgId } }),
    onSuccess: async (_r, org) => {
      // Tudo que foi carregado pertence à empresa anterior: descarta e recarrega.
      await queryClient.cancelQueries();
      queryClient.removeQueries({ queryKey: ["fc"] });
      await queryClient.invalidateQueries({ queryKey: ["my-products"] });
      toast.success(`Agora você está em ${org.name}`);
      await navigate({ to: "/flowclean", replace: true });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/**
 * Troca de empresa do FlowClean. Só aparece quando o usuário tem acesso a mais
 * de uma (ex.: a própria e a de um cliente que o adicionou como administrador).
 */
export function FcOrgSwitcher({
  variant = "sidebar",
  className,
}: {
  variant?: "sidebar" | "light";
  className?: string;
}) {
  const { data: orgs } = useQuery(fcOrgsQuery);
  const switchOrg = useSwitchOrg();
  if (!orgs || orgs.length < 2) return null;
  const current = orgs.find((o) => o.current) ?? orgs[0]!;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={switchOrg.isPending}
          className={cn(
            "flex min-w-0 items-center gap-2 rounded-lg text-left text-sm transition-colors",
            variant === "sidebar"
              ? "w-full border border-sidebar-border px-2.5 py-2 hover:bg-sidebar-accent/60"
              : "max-w-[60vw] rounded-full bg-white/15 px-3 py-1.5 text-white hover:bg-white/25",
            className,
          )}
          aria-label="Trocar de empresa"
        >
          {switchOrg.isPending ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          ) : (
            <Building2
              className={cn(
                "h-4 w-4 shrink-0",
                variant === "sidebar" ? "text-muted-foreground" : "text-white/90",
              )}
            />
          )}
          <span className="min-w-0 flex-1 truncate font-medium">{current.name}</span>
          <ChevronsUpDown
            className={cn(
              "h-4 w-4 shrink-0",
              variant === "sidebar" ? "text-muted-foreground" : "text-white/80",
            )}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Suas empresas no FlowClean
        </DropdownMenuLabel>
        {orgs.map((o) => (
          <DropdownMenuItem
            key={o.orgId}
            disabled={o.current}
            onSelect={() => switchOrg.mutate({ orgId: o.orgId, name: o.name })}
            className="flex items-center gap-2"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate">{o.name}</span>
              <span className="block text-[11px] text-muted-foreground">
                {o.pendingActivation ? "FlowClean ainda não ativado" : FC_ROLE_LABEL[o.role]}
              </span>
            </span>
            {o.current && <Check className="h-4 w-4 shrink-0 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
