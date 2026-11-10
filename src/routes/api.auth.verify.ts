import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/auth/verify")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { verifyEmailToken } = await import("@/server/auth");
        const token = new URL(request.url).searchParams.get("token");
        const result = token ? verifyEmailToken(token) : { ok: false };
        const status = result.ok ? "1" : "0";
        return new Response(null, {
          status: 302,
          headers: { location: `/?verified=${status}` },
        });
      },
    },
  },
});
