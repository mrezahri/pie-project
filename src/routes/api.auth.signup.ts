import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/auth/signup")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { ensureSameOrigin, jsonError } = await import("@/server/http");
        const { createUser, sessionCookie, isHttpsRequest } = await import("@/server/auth");
        const originError = ensureSameOrigin(request);
        if (originError) return originError;
        let body: { email?: string; password?: string; fullName?: string } | null = null;
        try {
          body = (await request.json()) as { email?: string; password?: string; fullName?: string };
        } catch {
          body = null;
        }
        if (!body?.email || !body?.password)
          return jsonError("Email and password are required.", 400);
        const result = createUser(body.email, body.password, body.fullName ?? "");
        if (!result.ok) return jsonError(result.error, result.status);

        if (result.session) {
          return Response.json(
            { user: result.user },
            { headers: { "set-cookie": sessionCookie(result.session, isHttpsRequest(request)) } },
          );
        }

        // Email verification is enabled: surface the verification link so the
        // account owner can confirm it without an external mail server.
        if (result.verificationUrl) {
          console.info(
            `[BreakBite] Email verification link for ${result.user.email}: ${result.verificationUrl}`,
          );
        }
        return Response.json({
          needsVerification: true,
          verificationUrl: result.verificationUrl,
        });
      },
    },
  },
});
