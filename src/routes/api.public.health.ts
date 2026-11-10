import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () => {
        const { getDb } = await import("@/server/db");
        try {
          getDb().prepare("SELECT 1").get();
          return Response.json({ status: "ok", database: "ok" });
        } catch (error) {
          console.error("[health] database check failed", error);
          return Response.json({ status: "degraded", database: "error" }, { status: 500 });
        }
      },
    },
  },
});
