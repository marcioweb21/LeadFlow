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
      { property: "og:description", content: "Quiz, CRM, pipeline inteligente e tarefas do SDR em um só fluxo." },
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
        'IMPLEMENTAÇÃO DA AGENDA COMERCIAL — PARTE 3

Reagendamento e disponibilidade real

Continue a implementação existente da Agenda.

Não recriar funcionalidades já implementadas.

1. REAGENDAR

Ao clicar em:

Reagendar

abrir seletor de:

Data

Horário

Responsável

Duração

Mostrar somente horários realmente disponíveis.

2. AO CONFIRMAR

Quando uma reunião for reagendada:

Atualizar a reunião.

Atualizar o calendário.

Atualizar o lead.

Atualizar responsável caso tenha sido alterado.

Atualizar tarefas relacionadas.

Recalcular lembretes.

Liberar imediatamente o horário anterior.

Mostrar o novo horário imediatamente na Agenda.

Registrar o reagendamento na timeline.

Exemplo:

"Reunião reagendada de 14/08 às 14:00 para 15/08 às 15:00."

3. REGRA CRÍTICA

O horário anterior deve ficar imediatamente disponível.

Exemplo:

14:00 ocupado.

Lead reagendado para 16:00.

Resultado:

14:00 → disponível
16:00 → ocupado

Nunca deixar o horário antigo bloqueado após o reagendamento.

4. DISPONIBILIDADE

Criar lógica real de disponibilidade por responsável.

Cada responsável pode possuir:

dias disponíveis

horário inicial

horário final

duração padrão

intervalo entre reuniões

limite de reuniões por período

Exemplo:

SDR Ricardo:
09:00–18:00

SDR Yasmin:
10:00–17:00

Não permitir duas reuniões simultâneas para o mesmo responsável.

5. DURAÇÃO

Permitir:

15 minutos

30 minutos

45 minutos

60 minutos

Também permitir duração padrão configurável.

6. DRAG AND DROP

Na visão semanal, permitir arrastar uma reunião para outro horário.

Ao soltar, abrir confirmação:

Reagendar reunião?

Mostrar:

Data anterior
Horário anterior

↓

Nova data
Novo horário

Botões:

Cancelar
Confirmar reagendamento

Ao confirmar, executar exatamente a mesma lógica de reagendamento descrita acima.

7. JANELA DE DISPONIBILIDADE

Criar uma janela móvel configurável.

Permitir configurar:

quantidade de dias disponíveis

dias da semana

horário inicial

horário final

duração padrão

intervalo entre reuniões

limite de reuniões

responsáveis disponíveis

Dias fora da janela podem aparecer na interface, mas devem ser tratados como indisponíveis para novos agendamentos.

Não criar lógica paralela de calendário. Integrar com os dados existentes.' (on element 'body' at '/src/routes/index.tsx:1')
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
