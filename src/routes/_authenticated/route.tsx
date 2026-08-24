import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { ensureValidAccessToken, readStoredSession } from "@/lib/auth-session";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const session = readStoredSession();
    if (!session || !(await ensureValidAccessToken())) {
      throw redirect({ to: "/auth" });
    }
    return { user: session.user };
  },
  component: () => <Outlet />,
});
