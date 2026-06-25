import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { parseJsonl, analyze } from "@/lib/analyzer";

const Body = z.object({
  jsonl: z.string().min(1),
  sessionId: z.string().optional(),
});

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

export const Route = createFileRoute("/api/public/analyze/metrics")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        try {
          const { jsonl, sessionId } = Body.parse(await request.json());
          const session = parseJsonl(jsonl, sessionId);
          const analysis = analyze(session);
          return Response.json(analysis, { headers: CORS });
        } catch (e) {
          return Response.json(
            { error: (e as Error).message },
            { status: 400, headers: CORS },
          );
        }
      },
    },
  },
});
