import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { ensureValidAccessToken } from "@/lib/auth-session";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getSession();
    const token = data.session?.access_token ?? (await ensureValidAccessToken());
    if (error || !data.session || !token) {
      throw redirect({ to: "/auth" });
    }
    return { user: data.session.user };
  },
  component: () => <Outlet />,
});
