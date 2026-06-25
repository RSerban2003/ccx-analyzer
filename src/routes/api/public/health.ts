import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () =>
        Response.json({ ok: true, name: "ccx-analyzer", version: "0.1.0" }),
    },
  },
});
