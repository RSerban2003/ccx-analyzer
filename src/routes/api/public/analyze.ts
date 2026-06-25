import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { analyzeSession } from "@/lib/analyzer";

const Body = z.object({
  jsonl: z.string().min(1),
  sessionId: z.string().optional(),
  ai: z
    .object({
      apiKey: z.string().min(1),
      model: z.string().min(1),
      baseUrl: z.string().url().optional(),
    })
    .optional(),
});

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
};

export const Route = createFileRoute("/api/public/analyze")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        let parsed;
        try {
          parsed = Body.parse(await request.json());
        } catch (e) {
          return Response.json(
            { error: "Invalid body", details: (e as Error).message },
            { status: 400, headers: CORS },
          );
        }
        try {
          const analysis = await analyzeSession(parsed.jsonl, {
            sessionIdFallback: parsed.sessionId,
            ai: parsed.ai,
          });
          return Response.json(analysis, { headers: CORS });
        } catch (e) {
          return Response.json(
            { error: (e as Error).message },
            { status: 500, headers: CORS },
          );
        }
      },
    },
  },
});
