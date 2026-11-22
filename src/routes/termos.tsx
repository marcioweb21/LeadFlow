import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";

export const Route = createFileRoute("/termos")({
  head: () => ({ meta: [{ title: "Termos de Uso — LeadFlow" }] }),
  component: () => (
    <LegalPage title="Termos de Uso" updated="22/11/2026">
      <p>
        Estes termos regem o uso do LeadFlow e do FlowClean, plataformas operadas pela Veazzy. Ao criar uma conta
        ou acessar a plataforma, você concorda com eles.
      </p>
      <h2>Conta e acesso</h2>
      <ul>
        <li>Você é responsável por manter sua senha em sigilo e pelas ações feitas com sua conta.</li>
        <li>Administradores de cada organização definem quem acessa os dados dela e com quais permissões.</li>
      </ul>
      <h2>Uso adequado</h2>
      <p>
        É proibido usar a plataforma para atividades ilegais, envio de spam ou tentativa de acessar dados de outras
        organizações. Contas que violarem estas regras podem ser bloqueadas.
      </p>
      <h2>Dados</h2>
      <p>
        Os dados inseridos pertencem à organização que os cadastrou. O tratamento de dados pessoais segue a nossa{" "}
        <a href="/privacidade">Política de Privacidade</a>.
      </p>
      <h2>Contato</h2>
      <p>
        Dúvidas: <a href="mailto:veazzyagency@gmail.com">veazzyagency@gmail.com</a>.
      </p>
    </LegalPage>
  ),
});
