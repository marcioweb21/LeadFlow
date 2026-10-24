import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Imports sob demanda: o beforeLoad fica no pacote inicial de TODAS as páginas
    // (inclusive formulários e agendas públicas). Importar o cliente do banco aqui
    // de forma estática obrigava visitantes anônimos a baixar a biblioteca de login.
    const [{ supabase }, { ensureValidAccessToken }] = await Promise.all([
      import("@/integrations/supabase/client"),
      import("@/lib/auth-session"),
    ]);
    const { data, error } = await supabase.auth.getSession();
    const token = data.session?.access_token ?? (await ensureValidAccessToken());
    if (error || !data.session || !token) {
      throw redirect({ to: "/auth" });
    }
    return { user: data.session.user };
  },
  component: () => <Outlet />,
});
