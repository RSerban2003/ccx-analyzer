import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { exportAnalysis, AnalysisSchema } from "@/lib/analyzer";

const Body = z.object({
  analysis: AnalysisSchema,
  format: z.enum(["json", "csv", "md"]),
});

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

export const Route = createFileRoute("/api/public/export")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        try {
          const { analysis, format } = Body.parse(await request.json());
          const out = exportAnalysis(analysis, format);
          return new Response(out.body, {
            headers: {
              ...CORS,
              "content-type": out.contentType,
              "content-disposition": `attachment; filename="${out.filename}"`,
            },
          });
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
