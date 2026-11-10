// Server-function middleware that resolves the signed-in account from the
// session cookie. Cookie-based auth means no client-side token handling is
// needed — the browser sends the httpOnly cookie with every same-origin call.
//
// Note: this file lives outside `src/server/` because it is imported by the
// server-fn definitions, which are part of the client module graph. Its
// top-level imports stay browser-safe; all server-only work (session lookup
// against the SQLite backend) happens through dynamic imports inside the
// `.server()` callback, which only exists in the server bundle.

import { createMiddleware } from "@tanstack/react-start";

export const requireAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { getSessionUser, purgeExpiredSessions } = await import("@/server/auth");
  const request = getRequest();
  const user = request ? getSessionUser(request) : null;
  if (!user) throw new Error("Sign in to continue");
  // Cheap housekeeping piggybacked on authenticated traffic.
  purgeExpiredSessions();
  return next({ context: { user } });
});
