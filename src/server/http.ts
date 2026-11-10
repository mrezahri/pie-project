// Small HTTP helpers shared by the auth API routes.

/** Rejects cross-site form posts (same-origin cookie auth, so Origin matters). */
export function ensureSameOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (!origin) return null; // non-browser clients and same-origin GETs
  const host = request.headers.get("host");
  if (!host) return new Response("Missing host", { status: 400 });
  try {
    const parsed = new URL(origin);
    if (parsed.host !== host) return new Response("Cross-origin request rejected", { status: 403 });
  } catch {
    return new Response("Invalid origin", { status: 403 });
  }
  return null;
}

export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

export function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}
