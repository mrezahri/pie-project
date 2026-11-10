import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/auth/signin")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { ensureSameOrigin, jsonError } = await import("@/server/http");
        const { signIn, sessionCookie, isHttpsRequest } = await import("@/server/auth");
        const originError = ensureSameOrigin(request);
        if (originError) return originError;
        let body: { email?: string; password?: string } | null = null;
        try {
          body = (await request.json()) as { email?: string; password?: string };
        } catch {
          body = null;
        }
        if (!body?.email || !body?.password)
          return jsonError("Email and password are required.", 400);
        const result = signIn(body.email, body.password);
        if (!result.ok) return jsonError(result.error, result.status);
        return Response.json(
          { user: result.user },
          { headers: { "set-cookie": sessionCookie(result.session, isHttpsRequest(request)) } },
        );
      },
    },
  },
});
