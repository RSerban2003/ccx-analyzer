import type { Analysis } from "./types";

export type ExportFormat = "json" | "csv" | "md";

export function exportAnalysis(a: Analysis, format: ExportFormat): { body: string; contentType: string; filename: string } {
  const base = `ccx-${a.session.id}`;
  if (format === "json") {
    return {
      body: JSON.stringify(a, null, 2),
      contentType: "application/json",
      filename: `${base}.json`,
    };
  }
  if (format === "csv") {
    const rows = [
      ["metric", "value"],
      ["session_id", a.session.id],
      ["turns", String(a.session.turnCount)],
      ["user_turns", String(a.session.userTurnCount)],
      ["assistant_turns", String(a.session.assistantTurnCount)],
      ["prompts_avg_chars", String(a.prompts.avgChars)],
      ["prompts_vague", String(a.prompts.vagueCount)],
      ["prompts_has_context_pct", String(a.prompts.hasContextPct)],
      ["prompts_has_goal_pct", String(a.prompts.hasExplicitGoalPct)],
      ["tokens_input", String(a.tokens.totalInput)],
      ["tokens_output", String(a.tokens.totalOutput)],
      ["tokens_cache_read", String(a.tokens.totalCacheRead)],
      ["estimated_cost_usd", String(a.tokens.estimatedCostUsd ?? 0)],
      ["tool_calls", String(a.tools.totalCalls)],
      ["tool_errors", String(a.tools.errorCount)],
      ["tool_error_rate_pct", String(a.tools.errorRate)],
      ["retry_loops", String(a.tools.retryLoops.length)],
      ["score_prompt", String(a.scores.promptStructure)],
      ["score_efficiency", String(a.scores.efficiency)],
      ["score_tool_use", String(a.scores.toolUse)],
      ["score_outcome", String(a.scores.outcome)],
      ["score_overall", String(a.scores.overall)],
    ];
    const csv = rows.map((r) => r.map(csvEsc).join(",")).join("\n");
    return { body: csv, contentType: "text/csv", filename: `${base}.csv` };
  }
  // markdown
  const md = `# Claude Code Session Report — \`${a.session.id}\`

| Score | Value |
|---|---|
| Overall | **${a.scores.overall}** |
| Prompt structure | ${a.scores.promptStructure} |
| Token efficiency | ${a.scores.efficiency} |
| Tool use | ${a.scores.toolUse} |
| Outcome | ${a.scores.outcome} |

## Session
- Turns: ${a.session.turnCount} (user ${a.session.userTurnCount} / assistant ${a.session.assistantTurnCount})
- Duration: ${a.session.durationMs ? Math.round(a.session.durationMs / 1000) + "s" : "n/a"}
- Working dir: \`${a.session.cwd ?? "n/a"}\`

## Prompts
- Avg chars: ${a.prompts.avgChars} (median ${a.prompts.medianChars})
- Has context: ${a.prompts.hasContextPct}% — Has explicit goal: ${a.prompts.hasExplicitGoalPct}%
- Vague prompts: ${a.prompts.vagueCount}
- Type mix: ${Object.entries(a.prompts.typeBreakdown).map(([k, v]) => `${k}=${v}`).join(", ")}

### Flagged samples
${a.prompts.samples.map((s) => `- **#${s.turnIndex}** (${s.flags.join(", ")}): ${s.text.replace(/\n/g, " ")}`).join("\n") || "_none_"}

## Tokens
- Input: ${a.tokens.totalInput.toLocaleString()} ${a.tokens.estimated ? "(estimated)" : ""}
- Output: ${a.tokens.totalOutput.toLocaleString()}
- Cache read: ${a.tokens.totalCacheRead.toLocaleString()}
- Estimated cost: $${a.tokens.estimatedCostUsd ?? 0}

## Tools
- Total calls: ${a.tools.totalCalls} — errors: ${a.tools.errorCount} (${a.tools.errorRate}%)
- Retry loops: ${a.tools.retryLoops.map((r) => `${r.tool}×${r.count}@${r.firstTurnIndex}`).join(", ") || "none"}
- Redundant reads: ${a.tools.redundantReads.map((r) => `${r.target}×${r.count}`).join(", ") || "none"}

## Outcomes
- Positive markers: ${a.outcomes.positiveMarkers} | Negative: ${a.outcomes.negativeMarkers} | Uncertainty: ${a.outcomes.uncertaintyMarkers}
- Edit-then-revert: ${a.outcomes.editThenRevertCount}
- First success at turn: ${a.outcomes.turnsToFirstSuccess ?? "n/a"}

${a.ai ? aiSection(a.ai) : ""}`;
  return { body: md, contentType: "text/markdown", filename: `${base}.md` };
}

function aiSection(ai: NonNullable<Analysis["ai"]>): string {
  return `## AI review (${ai.model})

**Prompt structure** — ${ai.promptStructure.score}
${ai.promptStructure.fixes.map((f) => `- ${f}`).join("\n")}

**Efficiency** — ${ai.efficiency.score}
${ai.efficiency.wasteExamples.map((f) => `- ${f}`).join("\n")}

**Tool use** — ${ai.toolUse.score}
${ai.toolUse.flaggedLoops.map((f) => `- ${f}`).join("\n")}

**Outcome** — ${ai.outcome.score}
${ai.outcome.derailments.map((f) => `- ${f}`).join("\n")}

### Top rewrite
**Before:**
> ${ai.topRewrite.before}

**After:**
> ${ai.topRewrite.after}
`;
}

function csvEsc(s: string): string {
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
