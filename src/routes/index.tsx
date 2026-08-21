import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, KanbanSquare, ListChecks, Shield, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sistema operacional comercial para agências" },
      {
        name: "description",
        content:
          "Quiz de qualificação, CRM, pipeline inteligente e tarefas do SDR em um só fluxo. Saiba qual lead atender agora e o que fazer com ele.",
      },
      { property: "og:title", content: "Sistema operacional comercial para agências" },
      { property: "og:description", content: "Quiz, CRM, pipeline inteligente e tarefas do SDR em um fluxo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Sparkles, title: "Quiz que qualifica", text: "Pontuação por resposta, classificação automática e lead criado direto no funil." },
  { icon: KanbanSquare, title: "Pipeline inteligente", text: "11 etapas padrão e a próxima ação definida a cada movimento de card." },
  { icon: ListChecks, title: "Fila do SDR", text: "Atrasado, agora, hoje: o time sempre sabe quem atender primeiro." },
  { icon: BarChart3, title: "Dashboard de verdade", text: "Taxa de agendamento, comparecimento, fechamento, ticket médio e receita." },
  { icon: Zap, title: "Automação sem esforço", text: "Tarefas criadas e recalculadas sozinhas conforme o lead avança." },
  { icon: Shield, title: "Multi-tenant seguro", text: "Cada agência com dados isolados por políticas de acesso no banco." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <div className="hidden">
        {'Agora implemente a funcionalidade de EDITAR uma automação existente.\n\nNa lista de Automações, quando o usuário clicar em:\n\n\"Editar\"\n\ndeverá abrir a mesma estrutura de configuração utilizada na criação.\n\nOs dados atuais deverão ser carregados.\n\nCampos:\n\nNome\n\nDescrição\n\nCategoria\n\nStatus\n\nConfigurações de execução\n\nConfiguração WhatsApp\n\nIMPORTANTE:\n\nAo editar uma automação ativa, apresentar uma proteção.\n\nExemplo:\n\n\"Esta automação está ativa.\"\n\n\"Alterações podem afetar novas execuções.\"\n\nNão bloquear automaticamente a edição, mas deixar claro que existem impactos.\n\nSe a alteração envolver configurações críticas, solicitar confirmação antes de salvar.\n\nNão interromper automaticamente enrollments já existentes nesta etapa.\n\nIsso será tratado pelo motor de execução e pelas regras de saída posteriormente.\n\nStatus\n\nPermitir:\n\nRascunho → Ativa\n\nAtiva → Pausada\n\nPausada → Ativa\n\nAtiva → Arquivada\n\nRascunho → Arquivada\n\nA lógica completa de execução será implementada posteriormente.\n\nNesta etapa, o status deve ser salvo corretamente.\n\nSalvar\n\nAo salvar:\n\nvalidar dados;\n\natualizar somente a automação selecionada;\n\natualizar updated_at;\n\npreservar created_at;\n\npreservar created_by.\n\nNão criar um novo registro.\n\nCancelar\n\nSe o usuário alterar dados e clicar em cancelar:\n\nmostrar confirmação:\n\n\"Você possui alterações não salvas. Deseja sair?\"\n\nOpções:\n\n\"Continuar editando\"\n\n\"Descartar alterações\"\n\nSegurança\n\nUm usuário somente poderá editar automações às quais possui permissão dentro da organização/workspace.\n\nNão permitir edição de outra organização.\n\nAo finalizar, testar:\n\neditar rascunho;\n\neditar ativa;\n\neditar pausada;\n\ncancelar edição;\n\nsalvar alteração;\n\ntentar acessar automação inexistente;\n\ntentar acessar automação de outra organização.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
      </div>
      
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-6">
        <img src="/leadflow-logo.png" alt="LeadFlow" className="h-8 w-auto object-contain" />
        <div className="ml-auto flex gap-2">
          <Link to="/auth">
            <Button variant="ghost" size="sm">Entrar</Button>
          </Link>
          <Link to="/auth">
            <Button size="sm">Começar grátis</Button>
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
          Para agências de marketing e vendas
        </p>
        <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Qual lead atender agora — e exatamente o que fazer com ele
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground">
          Do quiz de captação ao contrato fechado: captação, qualificação, CRM, pipeline inteligente e a fila de tarefas
          do SDR em um único fluxo conectado.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/auth">
            <Button size="lg">
              Criar minha operação <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card-soft p-6">
              <f.icon className="h-5 w-5 text-primary" />
              <h2 className="mt-3 text-sm font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        Operação Comercial · Fase 1 e 2 disponíveis: núcleo comercial e quizzes.
      </footer>
    </div>
  );
}
