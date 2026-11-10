import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/auth/signout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { destroySession, clearedSessionCookie } = await import("@/server/auth");
        destroySession(request);
        return Response.json(
          { success: true },
          { headers: { "set-cookie": clearedSessionCookie() } },
        );
      },
    },
  },
});
