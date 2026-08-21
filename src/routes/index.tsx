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
        'IMPLEMENTAÇÃO DA AGENDA COMERCIAL — PARTE 4

Operação SDR, tarefas e resultados das reuniões

Continue a implementação existente.

Não alterar funcionalidades existentes de CRM, tarefas ou automações. Integrar com elas.

1. AÇÕES DE HOJE

Criar dentro da Agenda uma seção:

Ações de hoje

Exemplos:

🔴 Confirmar reunião
João Silva
14:00
Prazo: agora

🟡 Enviar lembrete
Maria Oliveira
16:00
Prazo: 2 horas antes

🔵 Entrar em contato
Carlos Souza
Reunião amanhã
Prazo: hoje

Cada item deve possuir:

Abrir lead →

Abrir o drawer completo do lead.

2. LEMBRETES

Quando uma reunião for criada, gerar automaticamente as tarefas relacionadas utilizando a estrutura de tarefas existente.

Exemplo:

Ao agendar

"Confirmar reunião"

Antes da reunião

"Enviar lembrete"

Próximo da reunião

"Confirmar presença"

Depois da reunião

"Registrar resultado"

As tarefas devem respeitar o horário real da reunião.

Se a reunião for reagendada, recalcular automaticamente todas as tarefas futuras.

Não criar tarefas duplicadas.

3. NO-SHOW

Adicionar ação:

Marcar como no-show

Ao executar:

Atualizar status da reunião.

Registrar no lead.

Registrar na timeline.

Criar próxima ação.

Permitir reagendar.

Mostrar o lead como pendência na operação comercial.

Adicionar:

Reagendar reunião

4. REUNIÃO REALIZADA

Ao clicar:

Marcar como realizada

Abrir formulário:

Resultado da reunião

Cliente avançou

Proposta enviada

Follow-up necessário

Sem interesse

Sem fit

Fechou

Outro

Campo:

Observações

Campo opcional:

Valor da oportunidade

5. AO SALVAR

marcar reunião como realizada

registrar na timeline

atualizar etapa do funil somente quando existir regra configurada

criar próxima tarefa quando necessário

Não alterar automaticamente etapas do funil sem uma regra existente.

6. RESPONSÁVEL

Permitir alterar o responsável diretamente pela Agenda.

Ao alterar:

atualizar responsável da reunião

atualizar responsável do lead quando configurado

registrar alteração na timeline

atualizar calendário

atualizar tarefas

Permitir redistribuir reuniões entre SDRs e vendedores.

Tudo deve permanecer sincronizado com CRM e tarefas.'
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
