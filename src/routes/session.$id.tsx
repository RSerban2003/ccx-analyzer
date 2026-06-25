import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell, ScoreRing, Stat } from "@/components/app-shell";
import { exportAnalysis, type ExportFormat } from "@/lib/analyzer";
import { getSession, type StoredSession } from "@/lib/storage";

export const Route = createFileRoute("/session/$id")({
  component: SessionPage,
});

type Tab = "overview" | "timeline" | "prompts" | "tools";

function SessionPage() {
  const { id } = Route.useParams();
  const [s, setS] = useState<StoredSession | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("overview");

  useEffect(() => {
    setS(getSession(id) ?? null);
  }, [id]);

  if (s === undefined) {
    return (
      <AppShell>
        <div className="max-w-6xl mx-auto px-6 py-10 font-mono text-xs text-muted-foreground">
          loading…
        </div>
      </AppShell>
    );
  }
  if (s === null) {
    return (
      <AppShell>
        <div className="max-w-6xl mx-auto px-6 py-10">
          <div className="font-mono text-sm text-foreground">Session not found.</div>
          <Link to="/" className="font-mono text-xs text-primary underline mt-2 inline-block">
            ← back
          </Link>
        </div>
      </AppShell>
    );
  }
  const a = s.analysis;

  function download(format: ExportFormat) {
    const out = exportAnalysis(a, format);
    const blob = new Blob([out.body], { type: out.contentType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = out.filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="min-w-0">
            <Link
              to="/"
              className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
            >
              ← all sessions
            </Link>
            <h1 className="font-mono text-xl text-foreground mt-2 truncate">{s.name}</h1>
            <div className="font-mono text-[11px] text-muted-foreground mt-1">
              id <span className="text-foreground/70">{a.session.id}</span> ·{" "}
              {a.session.cwd && (
                <>
                  cwd <span className="text-foreground/70">{a.session.cwd}</span> ·{" "}
                </>
              )}
              {a.session.startedAt && new Date(a.session.startedAt).toLocaleString()}
            </div>
          </div>
          <div className="flex gap-2">
            {(["json", "csv", "md"] as ExportFormat[]).map((f) => (
              <button
                key={f}
                onClick={() => download(f)}
                className="font-mono text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-md border border-border hover:border-primary/60 hover:text-primary"
              >
                export .{f}
              </button>
            ))}
          </div>
        </div>

        <h2 className="sr-only">Scores</h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div className="rounded-lg border border-primary/40 bg-primary/5 p-4 col-span-2 md:col-span-1 flex flex-col items-center">
            <ScoreRing value={a.scores.overall} label="overall" />
          </div>
          <div className="rounded-lg border border-border bg-card/50 p-4 flex flex-col items-center">
            <ScoreRing value={a.scores.promptStructure} label="prompts" />
          </div>
          <div className="rounded-lg border border-border bg-card/50 p-4 flex flex-col items-center">
            <ScoreRing value={a.scores.efficiency} label="efficiency" />
          </div>
          <div className="rounded-lg border border-border bg-card/50 p-4 flex flex-col items-center">
            <ScoreRing value={a.scores.toolUse} label="tool use" />
          </div>
          <div className="rounded-lg border border-border bg-card/50 p-4 flex flex-col items-center">
            <ScoreRing value={a.scores.outcome} label="outcome" />
          </div>
        </div>


        <div className="border-b border-border/60 mb-6">
          {(["overview", "timeline", "prompts", "tools"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={
                "font-mono text-xs uppercase tracking-wider px-4 py-2 border-b-2 -mb-px " +
                (tab === t
                  ? "text-primary border-primary"
                  : "text-muted-foreground border-transparent hover:text-foreground")
              }
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "overview" && <Overview a={a} />}
        {tab === "timeline" && <Timeline a={a} jsonl={s.jsonl} />}
        {tab === "prompts" && <Prompts a={a} />}
        {tab === "tools" && <Tools a={a} />}
      </div>
    </AppShell>
  );
}

function Overview({ a }: { a: StoredSession["analysis"] }) {
  return (
    <div className="space-y-6">
      <h2 className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        statistics
      </h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="turns" value={a.session.turnCount} sub={`${a.session.userTurnCount} user / ${a.session.assistantTurnCount} asst`} />
        <Stat
          label="input tokens"
          value={a.tokens.totalInput.toLocaleString()}
          sub={a.tokens.estimated ? "estimated" : "from usage"}
        />
        <Stat label="output tokens" value={a.tokens.totalOutput.toLocaleString()} />
        <Stat label="est. cost" value={`$${a.tokens.estimatedCostUsd ?? 0}`} />
        <Stat label="tool calls" value={a.tools.totalCalls} sub={`${a.tools.errorRate}% errors`} />
        <Stat label="retry loops" value={a.tools.retryLoops.length} />
        <Stat label="redundant reads" value={a.tools.redundantReads.length} />
        <Stat
          label="cache read"
          value={a.tokens.totalCacheRead.toLocaleString()}
          sub="prompt caching"
        />
      </div>


      {a.ai && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-5">
          <h2 className="font-mono text-[10px] uppercase tracking-wider text-primary mb-3">
            AI review · {a.ai.model}
          </h2>
          <div className="grid md:grid-cols-2 gap-4 text-sm">
            <AiBlock title="Prompt structure" score={a.ai.promptStructure.score} items={a.ai.promptStructure.fixes} />
            <AiBlock title="Efficiency" score={a.ai.efficiency.score} items={a.ai.efficiency.wasteExamples} />
            <AiBlock title="Tool use" score={a.ai.toolUse.score} items={a.ai.toolUse.flaggedLoops} />
            <AiBlock title="Outcome" score={a.ai.outcome.score} items={a.ai.outcome.derailments} />
          </div>
          {a.ai.topRewrite.before && (
            <div className="mt-4 grid md:grid-cols-2 gap-3">
              <div className="rounded border border-destructive/30 bg-destructive/5 p-3">
                <div className="font-mono text-[10px] uppercase text-destructive mb-1">before</div>
                <div className="font-mono text-xs text-foreground whitespace-pre-wrap">
                  {a.ai.topRewrite.before}
                </div>
              </div>
              <div className="rounded border border-primary/30 bg-primary/5 p-3">
                <div className="font-mono text-[10px] uppercase text-primary mb-1">after</div>
                <div className="font-mono text-xs text-foreground whitespace-pre-wrap">
                  {a.ai.topRewrite.after}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AiBlock({ title, score, items }: { title: string; score: number; items: string[] }) {
  return (
    <div>
      <div className="font-mono text-xs text-foreground mb-1">
        {title} · <span className="text-primary">{score}</span>
      </div>
      <ul className="space-y-1">
        {items.map((it, i) => (
          <li key={i} className="font-mono text-xs text-muted-foreground">
            • {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Timeline({ a }: { a: StoredSession["analysis"]; jsonl: string }) {
  const max = Math.max(1, ...a.tokens.perTurn.map((t) => t.input + t.output));
  return (
    <div className="rounded-lg border border-border/60 bg-card/30 p-4">
      <h2 className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-4">
        tokens per assistant turn
      </h2>
      <div className="flex items-end gap-1 h-48">
        {a.tokens.perTurn.map((t) => {
          const total = t.input + t.output;
          const h = (total / max) * 100;
          return (
            <div
              key={t.turnIndex}
              className="flex-1 min-w-[4px] bg-primary/60 hover:bg-primary rounded-sm transition-colors"
              style={{ height: `${Math.max(2, h)}%` }}
              title={`turn ${t.turnIndex} · in ${t.input} · out ${t.output}`}
            />
          );
        })}
      </div>
      <h2 className="mt-6 font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-2">
        cumulative context size
      </h2>
      <div className="flex items-end gap-px h-20">
        {a.tokens.contextGrowth.map((c, i) => {
          const peak = Math.max(1, ...a.tokens.contextGrowth);
          const h = (c / peak) * 100;
          return (
            <div
              key={i}
              className="flex-1 bg-chart-2/60"
              style={{ height: `${Math.max(2, h)}%` }}
              title={`turn ${i} · ${c.toLocaleString()} tok`}
            />
          );
        })}
      </div>
    </div>
  );
}

function Prompts({ a }: { a: StoredSession["analysis"] }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="avg chars" value={a.prompts.avgChars} sub={`median ${a.prompts.medianChars}`} />
        <Stat label="has context" value={`${a.prompts.hasContextPct}%`} />
        <Stat label="has goal" value={`${a.prompts.hasExplicitGoalPct}%`} />
        <Stat label="vague" value={a.prompts.vagueCount} />
      </div>
      <div className="rounded-lg border border-border/60 bg-card/30 p-4">
        <h2 className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-3">
          type breakdown
        </h2>
        <div className="flex flex-wrap gap-2">
          {Object.entries(a.prompts.typeBreakdown).map(([k, v]) => (
            <span
              key={k}
              className="font-mono text-xs px-2 py-1 rounded border border-border text-foreground"
            >
              {k} <span className="text-primary">{v}</span>
            </span>
          ))}
        </div>
      </div>
      <div>
        <h2 className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-3">
          flagged prompts
        </h2>
        {a.prompts.samples.length === 0 ? (
          <div className="font-mono text-xs text-muted-foreground">none flagged.</div>
        ) : (
          <div className="space-y-2">
            {a.prompts.samples.map((s, i) => (
              <div
                key={i}
                className="rounded border border-border/60 bg-card/30 p-3 font-mono text-xs"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-muted-foreground">#{s.turnIndex}</span>
                  {s.flags.map((f) => (
                    <span key={f} className="text-[10px] px-1.5 py-0.5 rounded bg-destructive/20 text-destructive">
                      {f}
                    </span>
                  ))}
                </div>
                <div className="text-foreground whitespace-pre-wrap">{s.text}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Tools({ a }: { a: StoredSession["analysis"] }) {
  const entries = Object.entries(a.tools.byName).sort((x, y) => y[1] - x[1]);
  const max = Math.max(1, ...entries.map(([, v]) => v));
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="total calls" value={a.tools.totalCalls} />
        <Stat label="errors" value={a.tools.errorCount} sub={`${a.tools.errorRate}%`} />
        <Stat label="retry loops" value={a.tools.retryLoops.length} />
        <Stat label="tool/edit ratio" value={a.tools.toolToEditRatio} />
      </div>
      <div className="rounded-lg border border-border/60 bg-card/30 p-4">
        <h2 className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-3">
          calls by tool
        </h2>
        <div className="space-y-1.5">
          {entries.map(([name, n]) => (
            <div key={name} className="flex items-center gap-3">
              <div className="font-mono text-xs text-foreground w-40 truncate">{name}</div>
              <div className="flex-1 h-2 bg-border/40 rounded">
                <div
                  className="h-full bg-primary rounded"
                  style={{ width: `${(n / max) * 100}%` }}
                />
              </div>
              <div className="font-mono text-xs text-muted-foreground w-10 text-right">{n}</div>
            </div>
          ))}
        </div>
      </div>
      {a.tools.retryLoops.length > 0 && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4">
          <h2 className="font-mono text-[10px] uppercase tracking-wider text-destructive mb-2">
            retry loops
          </h2>
          {a.tools.retryLoops.map((r, i) => (
            <div key={i} className="font-mono text-xs text-foreground">
              {r.tool} ×{r.count} starting at turn {r.firstTurnIndex}
            </div>
          ))}
        </div>
      )}
      {a.tools.redundantReads.length > 0 && (
        <div className="rounded-lg border border-chart-3/40 bg-chart-3/5 p-4">
          <h2 className="font-mono text-[10px] uppercase tracking-wider text-chart-3 mb-2">
            redundant reads
          </h2>
          {a.tools.redundantReads.map((r, i) => (
            <div key={i} className="font-mono text-xs text-foreground">
              {r.target} ×{r.count}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
