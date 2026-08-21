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
        {'Agora adicione a seção de CONFIGURAÇÕES DE EXECUÇÃO da automação.\n\nIMPORTANTE:\n\nEssas configurações devem ser armazenadas na automação, mas ainda NÃO devem executar nenhuma ação.\n\nA execução real será implementada posteriormente.\n\nAdicionar uma seção:\n\n\"Configurações de execução\"\n\nEla deverá preparar a automação para controlar quando as ações poderão ocorrer.\n\nConfigurações:\n\nHorário de funcionamento\n\nOpção:\n\n\"Permitir execução somente em determinados horários\"\n\nQuando ativada:\n\nhorário inicial;\n\nhorário final.\n\nExemplo:\n\n08:00 → 18:00\n\nDias da semana\n\nPermitir selecionar:\n\nSegunda\n\nTerça\n\nQuarta\n\nQuinta\n\nSexta\n\nSábado\n\nDomingo\n\nPor padrão, sugerir segunda a sexta, mas não forçar caso a arquitetura atual permita configuração livre.\n\nFuso horário\n\nAdicionar configuração de timezone.\n\nPreferir utilizar o timezone da organização/workspace como padrão.\n\nPermitir override por automação somente se isso for compatível com a arquitetura.\n\nLimite de execução\n\nPreparar configuração:\n\n\"Limite de leads simultâneos\"\n\nExemplo:\n\n100\n\nSe não houver necessidade de implementação imediata, deixar a configuração preparada sem aplicar o comportamento ainda.\n\nIntervalo entre mensagens\n\nPreparar possibilidade futura de controlar intervalos mínimos entre envios.\n\nNão implementar ainda lógica de rate limiting nesta etapa.\n\nPausa automática\n\nPreparar configuração para:\n\n\"Permitir pausar automaticamente a automação em caso de erro.\"\n\nNão implementar ainda a regra completa.\n\nIMPORTANTE:\n\nEssas configurações devem ser armazenadas de forma estruturada.\n\nNão espalhar configurações aleatórias em várias colunas sem necessidade.\n\nUtilizar a estrutura definida na Etapa 1 ou criar somente os campos necessários.\n\nA interface deve explicar que algumas configurações somente terão efeito quando o motor de execução for implementado.\n\nNão executar nada.\n\nNão enviar WhatsApp.\n\nNão iniciar enrollment.\n\nAo finalizar, salvar e carregar corretamente as configurações.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
