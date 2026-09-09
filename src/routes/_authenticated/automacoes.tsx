import { AppShell } from "@/components/app-shell";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { 
  Workflow, 
  Plus, 
  Search, 
  Filter, 
  Play, 
  MessageSquare, 
  AlertCircle, 
  ChevronRight,
  MoreVertical,
  Clock,
  CheckCircle2,
  Settings,
  Users
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";

export const Route = createFileRoute("/_authenticated/automacoes")({
  component: AutomationsPage,
});


function AutomationsPage() {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todas");
  const [selectedAutomation, setSelectedAutomation] = useState<any>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const navigate = useNavigate();

  const { data: automations, isLoading, error } = useQuery({
    queryKey: ["automation-flows"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("automation_flows")
        .select(`
          *,
          steps:automation_steps(count),
          enrollments:automation_enrollments(count)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
  });

  const categories = ["Todas", "Follow-up", "Agendamento", "Lembretes", "Comercial"];
  
  const stats = [
    { label: "Automações ativas", value: automations?.filter(a => a.status === 'active').length ?? 0, icon: Play, color: "text-green-500" },
    { label: "Em execução agora", value: "0", icon: Clock, color: "text-blue-500" },
    { label: "Mensagens enviadas hoje", value: "0", icon: MessageSquare, color: "text-purple-500" },
    { label: "Erros", value: "0", icon: AlertCircle, color: "text-red-500" },
  ];

  const filteredAutomations = automations?.filter(a => {
    const matchesSearch = a.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === "Todas" || a.category === selectedCategory.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  return (
    <AppShell 
      title="Automações" 
      subtitle="Crie e gerencie automações de mensagens, follow-ups e lembretes."
      actions={
        <Button className="gap-2" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Criar automação
        </Button>
      }
    >
      <div className="space-y-8 pb-10">
        {/* Indicadores */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="card-soft p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                <stat.icon className={cn("h-4 w-4", stat.color)} />
              </div>
              <p className="mt-2 text-2xl font-bold">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Filtros e Busca */}
        <div className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                    selectedCategory === cat
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar automação..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button variant="outline" size="icon">
              <Filter className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Lista de Automações */}
        {isLoading ? (
          <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
            Carregando automações...
          </div>
        ) : filteredAutomations?.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center">
            <Workflow className="h-10 w-10 text-muted-foreground/40" />
            <h3 className="mt-4 text-lg font-semibold">Nenhuma automação encontrada</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Você ainda não criou automações para esta categoria ou termo de busca.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Button className="gap-2" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> Criar automação
              </Button>
              <Button variant="outline" onClick={() => { setSearch(""); setSelectedCategory("Todas"); }}>
                Limpar filtros
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredAutomations?.map((automation) => (
              <div 
                key={automation.id} 
                className="group card-soft p-5 cursor-pointer hover:border-primary/50 transition-all"
                onClick={() => setSelectedAutomation(automation)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Workflow className="h-5 w-5" />
                  </div>
                  <Badge variant={automation.status === 'active' ? 'default' : 'secondary'} className="capitalize">
                    {automation.status === 'active' ? 'Ativo' : 'Rascunho'}
                  </Badge>
                </div>
                <div className="mt-4">
                  <h3 className="font-semibold group-hover:text-primary transition-colors">{automation.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                    {automation.description || "Sem descrição definida."}
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <GitBranch className="h-3 w-3" /> {automation.steps?.[0]?.count || 0} etapas
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3" /> {automation.enrollments?.[0]?.count || 0} leads
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Painel Lateral de Detalhes */}
        <Sheet open={!!selectedAutomation} onOpenChange={() => setSelectedAutomation(null)}>
          <SheetContent className="w-full sm:max-w-md overflow-y-auto">
            <SheetHeader className="space-y-1">
              <div className="flex items-center justify-between">
                <Badge variant={selectedAutomation?.status === 'active' ? 'default' : 'secondary'} className="capitalize">
                  {selectedAutomation?.status === 'active' ? 'Ativo' : 'Rascunho'}
                </Badge>
                <Button variant="ghost" size="icon">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </div>
              <SheetTitle className="text-xl font-bold">{selectedAutomation?.name}</SheetTitle>
              <SheetDescription>
                {selectedAutomation?.description || "Configurações e prévia da automação."}
              </SheetDescription>
            </SheetHeader>

            <div className="mt-8 space-y-6">
              <div className="space-y-4">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Informações</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-lg bg-muted p-3">
                    <p className="text-xs text-muted-foreground">Categoria</p>
                    <p className="mt-1 text-sm font-medium capitalize">{selectedAutomation?.category || "Outros"}</p>
                  </div>
                  <div className="rounded-lg bg-muted p-3">
                    <p className="text-xs text-muted-foreground">Gatilho</p>
                    <p className="mt-1 text-sm font-medium capitalize">{selectedAutomation?.trigger_type || "Manual"}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Prévia do Fluxo</h4>
                  <Button variant="link" size="sm" className="h-auto p-0" onClick={() => navigate({ to: "/automacoes/$flowId", params: { flowId: selectedAutomation.id } })}>Editar fluxo</Button>
                </div>
                
                <div className="relative space-y-4 pl-4 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[2px] before:bg-border">
                  <div className="relative flex items-center gap-3">
                    <div className="absolute -left-[21px] flex h-2 w-2 rounded-full bg-primary" />
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Play className="h-4 w-4" />
                    </div>
                    <div className="text-sm">
                      <p className="font-medium">Início: {selectedAutomation?.trigger_type || "Gatilho manual"}</p>
                    </div>
                  </div>

                  {/* Mock das etapas para prévia visual */}
                  <div className="relative flex items-center gap-3">
                    <div className="absolute -left-[21px] flex h-2 w-2 rounded-full bg-border" />
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <MessageSquare className="h-4 w-4" />
                    </div>
                    <div className="text-sm">
                      <p className="font-medium">Enviar WhatsApp</p>
                      <p className="text-xs text-muted-foreground">Template: Primeiro Contato</p>
                    </div>
                  </div>

                  <div className="relative flex items-center gap-3">
                    <div className="absolute -left-[21px] flex h-2 w-2 rounded-full bg-border" />
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div className="text-sm">
                      <p className="font-medium">Aguardar 24 horas</p>
                    </div>
                  </div>

                  <div className="relative flex items-center gap-3">
                    <div className="absolute -left-[21px] flex h-2 w-2 rounded-full bg-border" />
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div className="text-sm">
                      <p className="font-medium">Fim do fluxo</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-6">
                <Button className="w-full gap-2" onClick={() => navigate({ to: "/automacoes/$flowId", params: { flowId: selectedAutomation.id } })}>
                  <Settings className="h-4 w-4" /> Abrir construtor de fluxo
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>

        <CreateAutomationDialog open={createOpen} onOpenChange={setCreateOpen} />
      </div>
    </AppShell>
  );
}

const TRIGGERS: { value: string; label: string }[] = [
  { value: "manual", label: "Manual" },
  { value: "lead_created", label: "Lead criado" },
  { value: "stage_changed", label: "Etapa alterada" },
  { value: "appointment_created", label: "Agendamento criado" },
  { value: "no_show", label: "No-show" },
  { value: "whatsapp_message_received", label: "Mensagem recebida no WhatsApp" },
];

const CATEGORY_OPTIONS = ["follow-up", "agendamento", "lembretes", "comercial", "other"];

function CreateAutomationDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [triggerType, setTriggerType] = useState("manual");
  const [category, setCategory] = useState("follow-up");

  const create = useMutation({
    mutationFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) throw new Error("Sessão expirada. Entre novamente.");

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("organization_id")
        .eq("id", userId)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile?.organization_id) throw new Error("Organização não encontrada para este usuário.");

      const { data, error } = await supabase
        .from("automation_flows")
        .insert({
          organization_id: profile.organization_id,
          name: name.trim(),
          description: description.trim() || null,
          trigger_type: triggerType,
          category,
          status: "draft",
          created_by: userId,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: async (flow) => {
      await queryClient.invalidateQueries({ queryKey: ["automation-flows"] });
      onOpenChange(false);
      setName("");
      setDescription("");
      toast.success("Automação criada");
      navigate({ to: "/automacoes/$flowId", params: { flowId: flow.id } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova automação</DialogTitle>
          <DialogDescription>
            Defina o nome e o gatilho. Você monta as etapas no construtor de fluxo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="flow-name">Nome</Label>
            <Input
              id="flow-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Follow-up de leads novos"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="flow-desc">Descrição</Label>
            <Textarea
              id="flow-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Opcional"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Gatilho</Label>
              <Select value={triggerType} onValueChange={setTriggerType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TRIGGERS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORY_OPTIONS.map((c) => (
                    <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={name.trim().length < 2 || create.isPending} onClick={() => create.mutate()}>
            {create.isPending ? "Criando…" : "Criar e abrir construtor"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Icones para o card de stats
const GitBranch = (props: any) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="6" x2="6" y1="3" y2="15" />
    <circle cx="18" cy="6" r="3" />
    <circle cx="6" cy="18" r="3" />
    <path d="M18 9a9 9 0 0 1-9 9" />
  </svg>
);
