import { z } from "zod";
import type { Analysis, Session } from "./types";
import { condenseSessionForAi } from "./metrics";

export const AiBlockSchema = z.object({
  promptStructure: z.object({ score: z.number(), fixes: z.array(z.string()) }),
  efficiency: z.object({ score: z.number(), wasteExamples: z.array(z.string()) }),
  toolUse: z.object({ score: z.number(), flaggedLoops: z.array(z.string()) }),
  outcome: z.object({ score: z.number(), derailments: z.array(z.string()) }),
  topRewrite: z.object({ before: z.string(), after: z.string() }),
});

export interface AiConfig {
  apiKey: string;
  model: string;
  baseUrl?: string; // default OpenAI
}

const SYSTEM = `You are an expert reviewer of Claude Code sessions. Analyze the transcript and return STRICT JSON matching the provided schema. Score each axis 0-100. Be concise, concrete, and actionable. Use exact quotes from the transcript when giving examples.`;

const SCHEMA_HINT = `Return JSON with shape:
{
  "promptStructure": { "score": number, "fixes": string[] (up to 3) },
  "efficiency": { "score": number, "wasteExamples": string[] (up to 3) },
  "toolUse": { "score": number, "flaggedLoops": string[] (up to 3) },
  "outcome": { "score": number, "derailments": string[] (up to 3) },
  "topRewrite": { "before": string, "after": string }
}`;

export async function runAiAnalysis(
  session: Session,
  deterministic: Analysis,
  cfg: AiConfig,
): Promise<Analysis["ai"]> {
  const base = cfg.baseUrl?.replace(/\/+$/, "") || "https://api.openai.com/v1";
  const url = `${base}/chat/completions`;
  const condensed = condenseSessionForAi(session);
  const userMsg = `Deterministic metrics (reference):
${JSON.stringify(
  {
    prompts: deterministic.prompts,
    tokens: { totalInput: deterministic.tokens.totalInput, totalOutput: deterministic.tokens.totalOutput },
    tools: { byName: deterministic.tools.byName, errorRate: deterministic.tools.errorRate, retryLoops: deterministic.tools.retryLoops },
    outcomes: deterministic.outcomes,
  },
  null,
  2,
)}

Transcript (condensed):
${condensed}

${SCHEMA_HINT}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: userMsg },
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
    }),
  });

  if (!res.ok) {
    const t = await res.text();
    throw new Error(`AI provider error ${res.status}: ${t.slice(0, 500)}`);
  }
  const json = await res.json();
  const content: string = json.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(content);
  const validated = AiBlockSchema.parse(parsed);
  return { model: cfg.model, ...validated };
}
