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
        {`Agora vamos continuar a implementação do sidebar de detalhes do lead criado na etapa anterior.

**Não recrie o sidebar.** Trabalhe sobre a estrutura já criada.

Use novamente o print anexado como referência visual.

Nesta etapa quero implementar o conteúdo principal de informações do lead.

## COLUNA ESQUERDA

Criar uma coluna para informações de contato.

Mostrar:

### WhatsApp

* número do lead;
* ícone do WhatsApp.

Utilizar a integração WhatsApp já existente.

Não criar uma nova integração.

### E-mail

Mostrar:

* label E-mail;
* endereço de e-mail.

### Instagram

Mostrar:

* label Instagram;
* @username.

### Origem

Mostrar a origem real do lead.

Exemplo:

Facebook

### Campanha

Mostrar a campanha real associada ao lead.

### UTMs

Mostrar:

* UTM Source
* UTM Medium
* UTM Campaign
* UTM Content
* UTM Term

Esses dados devem ser somente leitura.

Não alterar a estrutura atual de tracking.

---

# COLUNA DIREITA

Criar os cards comerciais semelhantes ao print.

## RESPONSÁVEL

Card contendo:

* título RESPONSÁVEL;
* avatar;
* nome do responsável;
* botão Alterar.

Ao clicar em Alterar:

* abrir seletor de usuários;
* permitir selecionar outro responsável;
* salvar usando a lógica existente;
* atualizar o sidebar;
* atualizar o Kanban;
* registrar no histórico se essa funcionalidade já existir.

Não criar uma nova lógica de usuários.

---

# REUNIÃO

Criar card REUNIÃO.

Mostrar:

* data;
* horário;
* duração;
* responsável/closer.

Adicionar botão:

Ver no calendário

Utilizar o calendário existente.

Não criar novo sistema de calendário.

---

# VALOR DO CLIENTE

Criar card:

VALOR DO CLIENTE

Mostrar o valor atual em destaque.

Adicionar:

Editar valor

Ao editar:

* salvar valor;
* atualizar sidebar;
* atualizar lead;
* utilizar mutation existente sempre que possível.

---

# ETAPA DO FUNIL

Criar card:

ETAPA DO FUNIL

Mostrar a etapa atual em um dropdown/select.

O usuário deve conseguir alterar a etapa diretamente no sidebar.

Ao alterar:

* atualizar lead;
* atualizar posição do card no Kanban;
* atualizar contador da etapa;
* manter automações existentes;
* registrar histórico quando aplicável.

Não criar uma segunda lógica de movimentação.

Utilizar a mesma mutation/função utilizada pelo Kanban.

---

# SCORE E STATUS

Criar dois cards pequenos lado a lado.

SCORE:

mostrar score real.

STATUS:

mostrar status real.

Utilizar as mesmas regras já existentes.

Não recalcular score dentro do sidebar.

---

# VISUAL

Manter:

* cards brancos;
* bordas suaves;
* border-radius;
* espaçamento compacto;
* labels menores;
* valores em destaque;
* badges coloridos;
* tipografia semelhante ao print.

Não alterar a identidade visual geral do CRM.

## CRITÉRIO DE ACEITE

Testar:

* abrir diferentes leads;
* verificar dados diferentes;
* alterar responsável;
* alterar valor;
* alterar etapa;
* confirmar atualização do Kanban;
* confirmar que UTMs permanecem corretas;
* confirmar que nenhum dado de um lead aparece em outro.

Não modificar funcionalidades fora do sidebar.`}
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
