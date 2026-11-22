// Gera os modelos de e-mail de autenticação em HTML para o Supabase Auth.
//
// Os modelos continuam sendo editados em src/lib/email-templates/*.tsx.
// Depois de alterar algum, rode:  node scripts/render-email-templates.mjs
// e cole o HTML gerado em supabase/templates/ no painel do Supabase
// (Authentication → Email Templates). As variáveis {{ .ConfirmationURL }},
// {{ .Token }}, {{ .Email }} e {{ .NewEmail }} são preenchidas pelo Supabase.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const jiti = createJiti(import.meta.url, { jsx: true, alias: { "@": join(root, "src") } });

const React = await jiti.import("react");
const { render } = await jiti.import("@react-email/render");

const SITE_NAME = "Lead Flow";
const SITE_URL = "{{ .SiteURL }}";
const URL = "{{ .ConfirmationURL }}";

const templates = [
  {
    file: "confirmation.html",
    subject: "Confirme seu e-mail",
    module: "signup",
    component: "SignupEmail",
    props: { siteName: SITE_NAME, siteUrl: SITE_URL, recipient: "{{ .Email }}", confirmationUrl: URL },
  },
  {
    file: "invite.html",
    subject: "Você foi convidado para o Lead Flow",
    module: "invite",
    component: "InviteEmail",
    props: { siteName: SITE_NAME, siteUrl: SITE_URL, confirmationUrl: URL },
  },
  {
    file: "magic_link.html",
    subject: "Seu link de acesso",
    module: "magic-link",
    component: "MagicLinkEmail",
    props: { siteName: SITE_NAME, confirmationUrl: URL },
  },
  {
    file: "recovery.html",
    subject: "Redefinir sua senha",
    module: "recovery",
    component: "RecoveryEmail",
    props: { siteName: SITE_NAME, confirmationUrl: URL },
  },
  {
    file: "email_change.html",
    subject: "Confirme a troca de e-mail",
    module: "email-change",
    component: "EmailChangeEmail",
    props: {
      siteName: SITE_NAME,
      oldEmail: "{{ .Email }}",
      email: "{{ .Email }}",
      newEmail: "{{ .NewEmail }}",
      confirmationUrl: URL,
    },
  },
  {
    file: "reauthentication.html",
    subject: "Seu código de verificação",
    module: "reauthentication",
    component: "ReauthenticationEmail",
    props: { token: "{{ .Token }}" },
  },
];

const outDir = join(root, "supabase", "templates");
mkdirSync(outDir, { recursive: true });

for (const t of templates) {
  const mod = await jiti.import(join(root, "src", "lib", "email-templates", `${t.module}.tsx`));
  const html = await render(React.createElement(mod[t.component], t.props));
  writeFileSync(join(outDir, t.file), html);
  console.log(`${t.file}  (assunto: ${t.subject})`);
}
