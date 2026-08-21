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
  { icon: Sparkles, title: "Quiz que qualifica", text: "Pontuação por resposta, classification automática e lead criado direto no funil." },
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
        {`ETAPA 10 — CONTROLE DO AGENDAMENTO

Agora implementar a lógica de respostas relacionadas ao agendamento.

O objetivo é fazer o CRM entender:

CONFIRMOU

REMARCOU

CANCELOU

SEM RESPOSTA

================================

CONDIÇÕES

Adicionar campos específicos no node Condição:

appointment.status

appointment.confirmed

appointment.rescheduled

appointment.canceled

appointment.completed

appointment.no_show

================================

EXEMPLO

Condição:

Status do agendamento

é igual a:

confirmed

SIM:

continuar para lembretes.

NÃO:

continuar confirmação.

================================

RESPOSTA DO WHATSAPP

Preparar estrutura para que uma resposta do lead possa atualizar o agendamento quando a automação estiver configurada para isso.

Exemplo:

Lead:

"SIM"

↓

Sistema identifica intenção de confirmação.

↓

appointment.status = confirmed

================================

NÃO DEPENDER APENAS DE TEXTO

Preparar arquitetura para suportar posteriormente:

botões;

quick replies;

palavras-chave;

resposta manual;

atualização manual pelo SDR.

================================

REMARCAR

Se:

lead solicita reagendamento

↓

appointment.status = reschedule_requested

ou utilizar mecanismo existente equivalente.

↓

Notificar SDR

OU

enviar link de reagendamento.

================================

CANCELAR

Se:

lead cancelar

↓

appointment.status = canceled

↓

parar lembretes futuros.

================================

SEM RESPOSTA

Se o lead não responder:

não marcar como confirmado automaticamente.

Manter:

status = scheduled

ou status equivalente.

Isso permite que o SDR saiba:

"Reunião ainda não confirmada."

================================

ALERTA SDR

Criar ação futura:

"Notificar responsável"

Exemplo:

"João não confirmou a reunião de amanhã às 14:00."

================================

IMPORTANTE

Não alterar automaticamente o status de uma reunião com base em qualquer mensagem.

A interpretação deve ser explícita e segura.

Evitar que:

"Não consigo hoje"

seja interpretado como:

"CONFIRMADO".

================================

REAGENDAMENTO

Quando o horário mudar:

- cancelar waits antigos;

- recalcular waits;

- manter histórico;

- continuar a automação vinculada ao mesmo appointment_id quando apropriado.

Se o sistema de agendamento criar um novo appointment_id:

tratar como novo agendamento conforme a regra configurada.

================================

ETAPA 10 — NO-SHOW E RECUPERAÇÃO

Agora criar a estrutura para lidar com reuniões que não aconteceram.

Esse fluxo NÃO deve ficar misturado com o lembrete.

Criar categoria:

RECUPERAÇÃO

================================

TRIGGER

appointment_no_show

Quando o agendamento for marcado como:

no_show

iniciar automação de recuperação.

================================

FLUXO

NO-SHOW

  ↓

AGUARDAR 15-30 MIN

  ↓

WHATSAPP

  ↓

AGUARDAR

  ↓

RESPONDEU?

 /       \\

SIM       NÃO

 │         │

 ▼         ▼

REAGENDAR  NOVA MENSAGEM

             │

             ▼

          ENCERRAR

================================

PRIMEIRA MENSAGEM

Tom:

humano;

curto;

sem culpa;

orientado a remarcar.

Exemplo conceitual:

"Oi {{"nome"}}, percebi que não conseguimos realizar nossa reunião hoje.

Se ainda fizer sentido para você, posso te enviar novos horários para remarcarmos."

Não inserir essa mensagem como fixa.

================================

REAGENDAMENTO

Se lead quiser remarcar:

enviar:

{{"link_reagendamento"}}

ou criar tarefa para SDR.

================================

NOVA TENTATIVA

Se não responder:

aguardar período configurado.

Depois:

segunda mensagem.

================================

LIMITE

Não permitir loop infinito.

Configurar:

máximo de tentativas.

Exemplo:

2 mensagens.

================================

SAÍDA

Se:

appointment_created

ou

appointment_rescheduled

ou

novo appointment confirmado

↓

encerrar recuperação anterior.

================================

STATUS

Manter:

appointment.status = no_show

Não mudar automaticamente para:

scheduled

apenas porque uma mensagem foi enviada.

Se novo agendamento for criado:

usar o novo appointment.

================================

SDR

Para reuniões de alto valor, preparar ação:

"Notificar SDR sobre no-show."

Exemplo:

⚠ João não compareceu à reunião de hoje às 14:00.

Ações:

[Reagendar]

[Assumir lead]

================================

MÉTRICAS

Registrar futuramente:

no_show

recovered

rescheduled

lost

Isso permitirá medir:

taxa de no-show

taxa de recuperação

taxa de reagendamento.

O fluxo de recuperação deve existir porque o trabalho não termina no momento do no-show; sistemas de lembrete eficazes normalmente tratam reagendamento e recuperação como parte do mesmo ciclo operacional. :contentReference[oaicite:3]{index:3}

================================

ETAPA 10 — VALIDAÇÃO COMPLETA

Agora validar todo o sistema de agendamento.

================================

TESTE 1 — NOVO AGENDAMENTO

Criar reunião.

Resultado:

appointment_created.

Automação de confirmação inicia.

================================

TESTE 2 — CONFIRMAÇÃO

Enviar resposta:

SIM

Resultado:

appointment.status = confirmed.

================================

TESTE 3 — LEMBRETE 24H

Criar reunião para amanhã.

Verificar:

wait calculado corretamente.

================================

TESTE 4 — LEMBRETE 1H

Verificar:

resume_at = appointment.start_at - 1 hora.

================================

TESTE 5 — LEMBRETE 10MIN

Verificar:

resume_at = appointment.start_at - 10 minutos.

================================

TESTE 6 — REAGENDAMENTO

Alterar:

15:00

para:

17:00

Resultado:

waits futuros recalculados.

Nenhuma mensagem deve ser enviada no horário antigo.

================================

TESTE 7 — CANCELAMENTO

Cancelar reunião.

Resultado:

lembretes futuros cancelados.

================================

TESTE 8 — SEM RESPOSTA

Não confirmar.

Resultado:

appointment continua não confirmado.

SDR poderá visualizar isso.

================================

TESTE 9 — NO-SHOW

Alterar:

status = no_show

Resultado:

automação de recuperação inicia.

================================

TESTE 10 — RECUPERAÇÃO

Lead responde:

"Quero remarcar."

Resultado:

fluxo direciona para reagendamento.

================================

TESTE 11 — NOVO AGENDAMENTO

Lead agenda novo horário.

Resultado:

automação anterior de recuperação é encerrada.

Novo appointment possui seu próprio ciclo.

================================

TESTE 12 — MÚLTIPLOS AGENDAMENTOS

Lead possui:

Appointment A

Appointment B

Garantir:

lembrete de A não utilizar horário de B.

================================

TESTE 13 — TIMEZONE

Criar appointment em timezone configurado.

Validar todos os waits.

================================

TESTE 14 — REUNIÃO EM MENOS DE 24H

Lead agenda reunião para daqui a 3 horas.

Fluxo:

WAIT 24H

já passou.

Aplicar a regra configurada:

Executar imediatamente

ou

pular.

================================

TESTE 15 — DUPLICIDADE

Enviar o mesmo evento de agendamento duas vezes.

Resultado:

não criar dois enrollments iguais.

================================

TESTE 16 — REGRESSÃO

Verificar:

- Leads

- Pipeline

- WhatsApp

- Conversas

- Agendamentos

- Automações

- Tarefas

- Dashboard

Nada existente pode ser quebrado.

================================

RESULTADO FINAL

Deverá ser possível construir visualmente:

AGENDAMENTO CRIADO

        ↓

CONFIRMAÇÃO

        ↓

AGUARDAR 24H ANTES

        ↓

LEMBRETE 24H

        ↓

AGUARDAR 1H ANTES

        ↓

LEMBRETE 1H

        ↓

AGUARDAR 10MIN ANTES

        ↓

LEMBRETE 10MIN

        ↓

AGENDAMENTO

      /       \\

COMPLETED    NO-SHOW

   │             │

   ▼             ▼

PÓS-REUNIÃO   RECUPERAÇÃO`}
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
