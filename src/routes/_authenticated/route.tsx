import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { clearStoredSession, readValidAccessToken, readStoredSession } from "@/lib/auth-session";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const session = readStoredSession();
    if (!session || !readValidAccessToken()) {
      clearStoredSession();
      throw redirect({ to: "/auth" });
    }
    return { user: session.user };
  },
  component: () => <Outlet />,
});
