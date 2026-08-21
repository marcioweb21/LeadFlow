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
        {'Agora implemente completamente a seção de INFORMAÇÕES BÁSICAS da criação de automações.\n\nCampos:\n\nNome\n\nLabel:\n\n\"Nome da automação\"\n\nPlaceholder:\n\n\"Ex: Follow-up 1 — Lead sem resposta\"\n\nRegras:\n\nobrigatório;\n\nmínimo de caracteres apropriado;\n\nmáximo de caracteres apropriado;\n\nremover espaços desnecessários no início/fim.\n\nO nome deve ser fácil de identificar na lista de automações.\n\nDescrição\n\nLabel:\n\n\"Descrição\"\n\nPlaceholder:\n\n\"Explique brevemente o objetivo desta automação.\"\n\nCampo opcional.\n\nPermitir uma descrição suficientemente longa para explicar o objetivo da automação.\n\nCategoria\n\nLabel:\n\n\"Categoria\"\n\nOpções:\n\nFollow-up\n\nAgendamento\n\nLembretes\n\nComercial\n\nOutros\n\nMapear corretamente para os valores armazenados no banco.\n\nStatus\n\nAo criar uma nova automação, o padrão deverá ser:\n\n\"Rascunho\"\n\nO usuário não deve iniciar automaticamente uma automação apenas por criá-la.\n\nIsso é importante.\n\nUma nova automação deve seguir:\n\nCRIAR\n↓\nRASCUNHO\n↓\nCONFIGURAR\n↓\nTESTAR\n↓\nATIVAR\n\nNunca:\n\nCRIAR\n↓\nATIVAR AUTOMATICAMENTE\n\nTambém exibir uma pequena explicação:\n\n\"Automação em rascunho não executa ações.\"\n\nValidação\n\nImpedir salvar quando:\n\nnome estiver vazio;\n\ncategoria não estiver definida;\n\norganização/workspace não estiver disponível;\n\nusuário atual não estiver identificado.\n\nMostrar mensagens de validação próximas aos campos.\n\nNão utilizar apenas toast para erros de formulário.\n\nNome duplicado\n\nNão impedir obrigatoriamente que duas automações tenham o mesmo nome, mas apresentar uma recomendação visual caso exista outra automação com nome idêntico.\n\nExemplo:\n\n\"Já existe uma automação com este nome.\"\n\nPermitir continuar caso a arquitetura atual não exija unicidade.\n\nIMPORTANTE:\n\nNão alterar estruturas existentes do CRM.\n\nNão modificar o modelo de leads, pipeline ou WhatsApp.\n\nAo salvar, persistir corretamente:\n\nname;\n\ndescription;\n\ncategory;\n\nstatus = draft;\n\norganization/workspace;\n\ncreated_by;\n\ntimestamps.\n\nAo finalizar, testar criação com:\n\ndados completos;\n\nnome vazio;\n\ndescrição vazia;\n\ncategoria vazia;\n\nnome longo;\n\ncaracteres especiais.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
