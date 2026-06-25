export * from "./types";
export { parseJsonl } from "./parse";
export { analyze, condenseSessionForAi } from "./metrics";
export { runAiAnalysis, AiBlockSchema, type AiConfig } from "./ai";
export { exportAnalysis, type ExportFormat } from "./export";

import { parseJsonl } from "./parse";
import { analyze } from "./metrics";
import { runAiAnalysis, type AiConfig } from "./ai";
import type { Analysis } from "./types";

export async function analyzeSession(
  jsonl: string,
  opts: { sessionIdFallback?: string; ai?: AiConfig } = {},
): Promise<Analysis> {
  const session = parseJsonl(jsonl, opts.sessionIdFallback ?? "session");
  const deterministic = analyze(session);
  if (opts.ai) {
    try {
      const ai = await runAiAnalysis(session, deterministic, opts.ai);
      return { ...deterministic, ai };
    } catch (e) {
      // Surface AI failures without blocking deterministic results
      return {
        ...deterministic,
        ai: {
          model: opts.ai.model,
          promptStructure: { score: 0, fixes: [`AI analysis failed: ${(e as Error).message}`] },
          efficiency: { score: 0, wasteExamples: [] },
          toolUse: { score: 0, flaggedLoops: [] },
          outcome: { score: 0, derailments: [] },
          topRewrite: { before: "", after: "" },
        },
      };
    }
  }
  return deterministic;
}
