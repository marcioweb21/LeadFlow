import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";

const attachStoredAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { readValidAccessToken } = await import("@/lib/auth-session");
  const token = readValidAccessToken();
  return next({
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
});

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  // Read the locally stored token without initializing the browser auth client.
  // This prevents an expired refresh token from starting a retry loop before login.
  functionMiddleware: [attachStoredAuth],
  requestMiddleware: [errorMiddleware, csrfMiddleware],
}));
