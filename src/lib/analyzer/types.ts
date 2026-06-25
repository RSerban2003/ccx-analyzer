import { z } from "zod";

// Normalized session model — independent of Claude Code's exact JSONL shape
export type Role = "user" | "assistant" | "system" | "tool";

export interface ToolCall {
  id?: string;
  name: string;
  input?: unknown;
  // matched tool_result text (if any)
  resultText?: string;
  isError?: boolean;
}

export interface Turn {
  index: number;
  role: Role;
  ts?: string;
  text: string;
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
  cacheCreateTokens?: number;
  model?: string;
  toolCalls?: ToolCall[];
}

export interface Session {
  id: string;
  source: "claude-code" | "normalized" | "unknown";
  cwd?: string;
  startedAt?: string;
  endedAt?: string;
  turns: Turn[];
}

export const AnalysisSchema = z.object({
  session: z.object({
    id: z.string(),
    source: z.string(),
    cwd: z.string().optional(),
    startedAt: z.string().optional(),
    endedAt: z.string().optional(),
    turnCount: z.number(),
    userTurnCount: z.number(),
    assistantTurnCount: z.number(),
    durationMs: z.number().optional(),
  }),
  prompts: z.object({
    count: z.number(),
    avgChars: z.number(),
    medianChars: z.number(),
    hasContextPct: z.number(),
    hasExplicitGoalPct: z.number(),
    vagueCount: z.number(),
    typeBreakdown: z.record(z.string(), z.number()),
    samples: z.array(
      z.object({
        turnIndex: z.number(),
        text: z.string(),
        chars: z.number(),
        flags: z.array(z.string()),
      }),
    ),
  }),
  tokens: z.object({
    totalInput: z.number(),
    totalOutput: z.number(),
    totalCacheRead: z.number(),
    totalCacheCreate: z.number(),
    estimated: z.boolean(),
    perTurn: z.array(
      z.object({
        turnIndex: z.number(),
        input: z.number(),
        output: z.number(),
      }),
    ),
    estimatedCostUsd: z.number().optional(),
    contextGrowth: z.array(z.number()),
  }),
  tools: z.object({
    totalCalls: z.number(),
    byName: z.record(z.string(), z.number()),
    errorCount: z.number(),
    errorRate: z.number(),
    retryLoops: z.array(
      z.object({
        tool: z.string(),
        count: z.number(),
        firstTurnIndex: z.number(),
      }),
    ),
    redundantReads: z.array(
      z.object({
        target: z.string(),
        count: z.number(),
      }),
    ),
    toolToEditRatio: z.number(),
  }),
  outcomes: z.object({
    turnsToFirstSuccess: z.number().nullable(),
    positiveMarkers: z.number(),
    negativeMarkers: z.number(),
    uncertaintyMarkers: z.number(),
    editThenRevertCount: z.number(),
    score: z.number(),
  }),
  scores: z.object({
    promptStructure: z.number(),
    efficiency: z.number(),
    toolUse: z.number(),
    outcome: z.number(),
    overall: z.number(),
  }),
  ai: z
    .object({
      model: z.string(),
      promptStructure: z.object({
        score: z.number(),
        fixes: z.array(z.string()),
      }),
      efficiency: z.object({
        score: z.number(),
        wasteExamples: z.array(z.string()),
      }),
      toolUse: z.object({
        score: z.number(),
        flaggedLoops: z.array(z.string()),
      }),
      outcome: z.object({
        score: z.number(),
        derailments: z.array(z.string()),
      }),
      topRewrite: z.object({
        before: z.string(),
        after: z.string(),
      }),
    })
    .optional(),
});

export type Analysis = z.infer<typeof AnalysisSchema>;
