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
        {'Agora, com base na auditoria realizada anteriormente, implemente a estrutura principal de dados para AUTOMAÇÕES.\n\nIMPORTANTE:\n\nPreserve todas as estruturas existentes que já funcionam.\n\nSe já existir alguma tabela equivalente, reutilize-a ou adapte-a somente se isso for seguro. NÃO crie tabelas duplicadas sem necessidade.\n\nA nova arquitetura deve permitir que o CRM tenha dezenas ou centenas de automações diferentes.\n\nCrie a entidade principal de automação, conceitualmente chamada:\n\nautomation_flows\n\nEla deverá possuir, no mínimo, campos equivalentes a:\n\nid\n\norganization_id / workspace_id, conforme o padrão atual do CRM\n\nname\n\ndescription\n\ncategory\n\nstatus\n\ntrigger_type\n\nis_active\n\ncreated_by\n\ncreated_at\n\nupdated_at\n\nUse os padrões de nomenclatura e tipos de dados já utilizados no projeto.\n\nO campo category deverá permitir categorias como:\n\nfollow_up\n\nappointment\n\nreminder\n\ncommercial\n\nother\n\nO status deverá permitir pelo menos:\n\ndraft\n\nactive\n\npaused\n\narchived\n\nIMPORTANTE:\n\nUma automação pertence a uma organização/workspace.\n\nEla NÃO pode ficar globalmente disponível para todas as empresas.\n\nO relacionamento com organização/workspace deve seguir exatamente o padrão de multi-tenancy já existente no CRM.\n\nTambém prepare a estrutura para futuramente suportar configurações como:\n\nhorário permitido para envio;\n\ndias permitidos para execução;\n\ntimezone;\n\nlimite de execução;\n\nnúmero de WhatsApp utilizado;\n\nresponsável;\n\nregras de saída;\n\nconfigurações adicionais.\n\nNão é necessário implementar toda a lógica desses recursos agora.\n\nO objetivo é criar uma base organizada e extensível.\n\nCrie índices apropriados para consultas frequentes, principalmente para:\n\norganization/workspace;\n\nstatus;\n\nis_active;\n\ncategory;\n\ncreated_at.\n\nCrie também os relacionamentos necessários com usuários/equipe e organização/workspace usando os padrões já existentes.\n\nNÃO criar ainda:\n\ninterface visual;\n\neditor de fluxo;\n\nenvio de WhatsApp;\n\nexecutor de automação;\n\ncondições;\n\ndelays;\n\nmensagens automáticas.\n\nNesta etapa estamos apenas construindo a entidade principal da automação.\n\nAo finalizar, valide se a migration foi aplicada corretamente e se não houve quebra nas tabelas existentes.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
