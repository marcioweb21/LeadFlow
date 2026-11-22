import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";

export const Route = createFileRoute("/privacidade")({
  head: () => ({ meta: [{ title: "Política de Privacidade — LeadFlow" }] }),
  component: () => (
    <LegalPage title="Política de Privacidade" updated="22/11/2026">
      <p>
        Esta política explica como o LeadFlow e o FlowClean, operados pela Veazzy, tratam os dados pessoais de
        quem usa a plataforma.
      </p>
      <h2>Dados que coletamos</h2>
      <ul>
        <li>Dados de cadastro: nome, e-mail e, no login com Google, a foto de perfil.</li>
        <li>Dados que você e sua equipe inserem na plataforma, como leads, clientes, serviços e tarefas.</li>
        <li>Registros técnicos de acesso, como data do último login, usados para segurança.</li>
      </ul>
      <h2>Como usamos</h2>
      <ul>
        <li>Para criar e manter sua conta e permitir o acesso aos recursos contratados.</li>
        <li>Para enviar e-mails do próprio sistema, como confirmação de cadastro, convites e redefinição de senha.</li>
        <li>Para proteger a plataforma contra acessos indevidos.</li>
      </ul>
      <p>Não vendemos dados pessoais e não os usamos para publicidade.</p>
      <h2>Compartilhamento</h2>
      <p>
        Os dados ficam armazenados em provedores de infraestrutura contratados para operar o serviço (hospedagem,
        banco de dados e envio de e-mails). Cada empresa cliente só acessa os dados da própria organização.
      </p>
      <h2>Seus direitos</h2>
      <p>
        Conforme a LGPD (Lei 13.709/2018), você pode pedir acesso, correção ou exclusão dos seus dados pelo e-mail{" "}
        <a href="mailto:veazzyagency@gmail.com">veazzyagency@gmail.com</a>.
      </p>
    </LegalPage>
  ),
});
