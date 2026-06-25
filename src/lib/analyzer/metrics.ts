import type { Session, Turn } from "./types";
import type { Analysis } from "./types";

const VAGUE_PATTERNS = [
  /^(fix|fix it|do it|continue|go|yes|no|try again|again|hmm|ok|okay|next|please|thanks?)\.?$/i,
  /^(what|why|how)\??$/i,
];

const POSITIVE_MARKERS = [
  /\b(works|working|fixed|great|perfect|awesome|nice|thanks|thank you|done|ship)\b/i,
];
const NEGATIVE_MARKERS = [
  /\b(still (broken|failing|wrong)|doesn'?t work|not working|error|broken|wrong|fail(ed)?)\b/i,
];
const UNCERTAINTY_MARKERS = [
  /\b(i think|i believe|might|maybe|probably|possibly|seems like|i'?m not sure|unclear)\b/i,
];

const HAS_GOAL = /\b(so that|in order to|because|the goal is|i want to|i need to|please)\b/i;
const HAS_CONTEXT = /\b(when|after|before|currently|right now|the file|the function|the component|the route|the bug|the error)\b/i;

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function classifyPrompt(text: string): string {
  const t = text.trim();
  if (!t) return "empty";
  if (/^\//.test(t)) return "command";
  if (/\?\s*$/.test(t)) return "question";
  if (/^(can|could|would|please|try|let'?s|use|add|remove|change|fix|refactor|implement|build|create|make|update|write)/i.test(t))
    return "instruction";
  if (t.split(/\s+/).length < 6) return "clarification";
  return "instruction";
}

// Rough token estimator: ~4 chars/token. Good enough when usage missing.
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

// Approx per-1k prices ($) for cost estimation. Best-effort; documented.
const PRICE_TABLE: Record<string, { in: number; out: number }> = {
  "claude-sonnet-4": { in: 0.003, out: 0.015 },
  "claude-sonnet-4-5": { in: 0.003, out: 0.015 },
  "claude-opus-4": { in: 0.015, out: 0.075 },
  "claude-haiku-4": { in: 0.0008, out: 0.004 },
  default: { in: 0.003, out: 0.015 },
};

function priceFor(model?: string) {
  if (!model) return PRICE_TABLE.default;
  const key = Object.keys(PRICE_TABLE).find((k) => model.includes(k));
  return key ? PRICE_TABLE[key] : PRICE_TABLE.default;
}

function clamp(n: number, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, n));
}

export function analyze(session: Session): Analysis {
  const userTurns = session.turns.filter((t) => t.role === "user" && t.text.trim());
  const asstTurns = session.turns.filter((t) => t.role === "assistant");

  // ---------- Prompts ----------
  const promptLens = userTurns.map((t) => t.text.length);
  const avg = promptLens.length ? promptLens.reduce((a, b) => a + b, 0) / promptLens.length : 0;
  const med = median(promptLens);
  const typeBreakdown: Record<string, number> = {};
  let hasCtx = 0,
    hasGoal = 0,
    vague = 0;
  const samples: Analysis["prompts"]["samples"] = [];
  for (const t of userTurns) {
    const type = classifyPrompt(t.text);
    typeBreakdown[type] = (typeBreakdown[type] ?? 0) + 1;
    const flags: string[] = [];
    if (HAS_CONTEXT.test(t.text)) hasCtx++;
    else flags.push("no-context");
    if (HAS_GOAL.test(t.text)) hasGoal++;
    else flags.push("no-explicit-goal");
    const isVague =
      VAGUE_PATTERNS.some((p) => p.test(t.text.trim())) || t.text.trim().length < 12;
    if (isVague) {
      vague++;
      flags.push("vague");
    }
    if (flags.length && samples.length < 8) {
      samples.push({ turnIndex: t.index, text: t.text.slice(0, 400), chars: t.text.length, flags });
    }
  }

  // ---------- Tokens ----------
  let totalIn = 0,
    totalOut = 0,
    totalCR = 0,
    totalCC = 0;
  let estimated = false;
  const perTurn: Analysis["tokens"]["perTurn"] = [];
  const contextGrowth: number[] = [];
  let costUsd = 0;
  for (const t of session.turns) {
    let inTok = t.inputTokens ?? 0;
    let outTok = t.outputTokens ?? 0;
    if (t.role === "assistant" && !t.inputTokens && !t.outputTokens) {
      estimated = true;
      outTok = estimateTokens(t.text);
    }
    totalIn += inTok;
    totalOut += outTok;
    totalCR += t.cacheReadTokens ?? 0;
    totalCC += t.cacheCreateTokens ?? 0;
    if (t.role === "assistant") {
      perTurn.push({ turnIndex: t.index, input: inTok, output: outTok });
      const p = priceFor(t.model);
      costUsd += (inTok / 1000) * p.in + (outTok / 1000) * p.out;
    }
    contextGrowth.push(totalIn + totalCR);
  }

  // ---------- Tools ----------
  const byName: Record<string, number> = {};
  let totalCalls = 0,
    errCount = 0;
  const fileReads = new Map<string, number>();
  let editLikeCalls = 0;
  const retryLoopsMap = new Map<string, { count: number; firstTurnIndex: number }>();
  let prevTool: { name: string; turnIndex: number; count: number; firstTurnIndex: number } | null =
    null;
  for (const t of asstTurns) {
    for (const c of t.toolCalls ?? []) {
      totalCalls++;
      byName[c.name] = (byName[c.name] ?? 0) + 1;
      if (c.isError) errCount++;
      const inp: any = c.input;
      const target = inp?.file_path || inp?.path || inp?.filePath;
      if (typeof target === "string") {
        if (/read|view|cat/i.test(c.name)) {
          fileReads.set(target, (fileReads.get(target) ?? 0) + 1);
        }
        if (/edit|write|patch|replace|update/i.test(c.name)) editLikeCalls++;
      }
      // retry detection: same tool repeated with error within a short run
      if (c.isError) {
        if (prevTool && prevTool.name === c.name) {
          prevTool.count++;
        } else {
          prevTool = { name: c.name, turnIndex: t.index, count: 1, firstTurnIndex: t.index };
        }
        if (prevTool.count >= 3) {
          retryLoopsMap.set(`${prevTool.name}@${prevTool.firstTurnIndex}`, {
            count: prevTool.count,
            firstTurnIndex: prevTool.firstTurnIndex,
          });
        }
      } else {
        prevTool = null;
      }
    }
  }
  const retryLoops = [...retryLoopsMap.entries()].map(([k, v]) => ({
    tool: k.split("@")[0],
    count: v.count,
    firstTurnIndex: v.firstTurnIndex,
  }));
  const redundantReads = [...fileReads.entries()]
    .filter(([, n]) => n >= 3)
    .map(([target, count]) => ({ target, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  const toolToEditRatio = editLikeCalls > 0 ? totalCalls / editLikeCalls : totalCalls;

  // ---------- Outcomes ----------
  let pos = 0,
    neg = 0,
    unc = 0,
    firstSuccess: number | null = null,
    editThenRevert = 0;
  for (const t of userTurns) {
    if (POSITIVE_MARKERS.some((p) => p.test(t.text))) {
      pos++;
      if (firstSuccess === null) firstSuccess = t.index;
    }
    if (NEGATIVE_MARKERS.some((p) => p.test(t.text))) neg++;
  }
  for (const t of asstTurns) {
    if (UNCERTAINTY_MARKERS.some((p) => p.test(t.text))) unc++;
  }
  // edit-then-revert: same file edited twice with an error or negative user reply between
  const editsByFile = new Map<string, number[]>();
  for (const t of asstTurns) {
    for (const c of t.toolCalls ?? []) {
      const inp: any = c.input;
      const target = inp?.file_path || inp?.path;
      if (target && /edit|write|patch|replace/i.test(c.name)) {
        if (!editsByFile.has(target)) editsByFile.set(target, []);
        editsByFile.get(target)!.push(t.index);
      }
    }
  }
  for (const [, idxs] of editsByFile) {
    if (idxs.length >= 2) editThenRevert += idxs.length - 1;
  }

  // ---------- Scores ----------
  const promptStructureScore = clamp(
    100 -
      (vague / Math.max(1, userTurns.length)) * 60 -
      ((userTurns.length - hasCtx) / Math.max(1, userTurns.length)) * 20 -
      ((userTurns.length - hasGoal) / Math.max(1, userTurns.length)) * 20,
  );
  const efficiencyScore = clamp(
    100 -
      Math.min(40, (totalIn / Math.max(1, asstTurns.length) / 8000) * 40) -
      Math.min(30, redundantReads.length * 5),
  );
  const toolUseScore = clamp(
    100 -
      Math.min(50, errCount * 4) -
      Math.min(30, retryLoops.reduce((a, b) => a + b.count, 0) * 5),
  );
  const outcomeScore = clamp(
    60 + pos * 8 - neg * 10 - unc * 2 - editThenRevert * 5,
  );

  const overall = Math.round(
    (promptStructureScore + efficiencyScore + toolUseScore + outcomeScore) / 4,
  );

  const durationMs =
    session.startedAt && session.endedAt
      ? Math.max(0, new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime())
      : undefined;

  return {
    session: {
      id: session.id,
      source: session.source,
      cwd: session.cwd,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      turnCount: session.turns.length,
      userTurnCount: userTurns.length,
      assistantTurnCount: asstTurns.length,
      durationMs,
    },
    prompts: {
      count: userTurns.length,
      avgChars: Math.round(avg),
      medianChars: Math.round(med),
      hasContextPct: userTurns.length ? Math.round((hasCtx / userTurns.length) * 100) : 0,
      hasExplicitGoalPct: userTurns.length ? Math.round((hasGoal / userTurns.length) * 100) : 0,
      vagueCount: vague,
      typeBreakdown,
      samples,
    },
    tokens: {
      totalInput: totalIn,
      totalOutput: totalOut,
      totalCacheRead: totalCR,
      totalCacheCreate: totalCC,
      estimated,
      perTurn,
      estimatedCostUsd: Math.round(costUsd * 10000) / 10000,
      contextGrowth,
    },
    tools: {
      totalCalls,
      byName,
      errorCount: errCount,
      errorRate: totalCalls ? Math.round((errCount / totalCalls) * 100) : 0,
      retryLoops,
      redundantReads,
      toolToEditRatio: Math.round(toolToEditRatio * 10) / 10,
    },
    outcomes: {
      turnsToFirstSuccess: firstSuccess,
      positiveMarkers: pos,
      negativeMarkers: neg,
      uncertaintyMarkers: unc,
      editThenRevertCount: editThenRevert,
      score: Math.round(outcomeScore),
    },
    scores: {
      promptStructure: Math.round(promptStructureScore),
      efficiency: Math.round(efficiencyScore),
      toolUse: Math.round(toolUseScore),
      outcome: Math.round(outcomeScore),
      overall,
    },
  };
}

// Build a condensed summary string for AI analysis — keeps tokens bounded.
export function condenseSessionForAi(session: Session, maxTurns = 40): string {
  const turns = session.turns.slice(0, maxTurns);
  const lines = turns.map((t) => {
    const tools = t.toolCalls?.length
      ? ` [tools: ${t.toolCalls.map((c) => c.name + (c.isError ? "(err)" : "")).join(", ")}]`
      : "";
    const txt = t.text.length > 600 ? t.text.slice(0, 600) + "…" : t.text;
    return `#${t.index} ${t.role.toUpperCase()}${tools}\n${txt}`;
  });
  return lines.join("\n\n---\n\n");
}
