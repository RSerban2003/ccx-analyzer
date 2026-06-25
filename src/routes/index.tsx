import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { parseJsonl, analyze, runAiAnalysis } from "@/lib/analyzer";
import {
  deleteSession,
  getSettings,
  listSessions,
  saveSession,
  type StoredSession,
} from "@/lib/storage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ccx — Claude Code Session Analyzer" },
      {
        name: "description",
        content:
          "Drop a Claude Code session JSONL file to get deterministic prompt-structure, token, tool-use, and outcome analytics. Local, free, BYO AI key.",
      },
      { property: "og:title", content: "ccx — Claude Code Session Analyzer" },
      {
        property: "og:description",
        content: "Deterministic analytics for Claude Code transcripts. Self-hostable, BYO key.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<StoredSession[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useAi, setUseAi] = useState(false);
  const [pasted, setPasted] = useState("");

  useEffect(() => {
    setSessions(listSessions());
  }, []);

  async function ingest(jsonl: string, name: string) {
    setBusy(true);
    setError(null);
    try {
      const session = parseJsonl(jsonl, name.replace(/\.jsonl?$/i, ""));
      if (session.turns.length === 0) throw new Error("No turns found in file");
      const base = analyze(session);
      let final = base;
      if (useAi) {
        const settings = getSettings();
        if (!settings.apiKey) throw new Error("Set an API key in Settings to enable AI analysis.");
        const ai = await runAiAnalysis(session, base, {
          apiKey: settings.apiKey,
          model: settings.model,
          baseUrl: settings.baseUrl,
        });
        final = { ...base, ai };
      }
      const id = `${Date.now().toString(36)}-${session.id.slice(0, 8)}`;
      const stored: StoredSession = {
        id,
        name,
        createdAt: Date.now(),
        jsonl,
        analysis: final,
      };
      saveSession(stored);
      navigate({ to: "/session/$id", params: { id } });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onFiles(files: FileList | null) {
    if (!files || !files.length) return;
    for (const f of Array.from(files)) {
      const txt = await f.text();
      await ingest(txt, f.name);
    }
  }

  function onRemove(id: string) {
    deleteSession(id);
    setSessions(listSessions());
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-6 py-10">
        <h1 className="font-mono text-2xl text-foreground">
          analyze a <span className="text-primary">claude code</span> session
        </h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-2xl">
          Drop a session JSONL file (usually at{" "}
          <code className="text-primary">~/.claude/projects/&lt;dir&gt;/&lt;id&gt;.jsonl</code>) or
          paste the contents. Everything is processed and stored locally in your browser. No
          accounts, no servers, no telemetry.
        </p>

        <div className="mt-8 grid md:grid-cols-2 gap-6">
          <label
            className="rounded-xl border-2 border-dashed border-border hover:border-primary/60 transition-colors p-8 flex flex-col items-center justify-center cursor-pointer bg-card/30"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              onFiles(e.dataTransfer.files);
            }}
          >
            <input
              type="file"
              accept=".jsonl,.json,.txt"
              multiple
              className="hidden"
              onChange={(e) => onFiles(e.target.files)}
            />
            <div className="font-mono text-sm text-foreground">drop .jsonl here</div>
            <div className="font-mono text-xs text-muted-foreground mt-1">or click to browse</div>
          </label>

          <div className="rounded-xl border border-border bg-card/30 p-4">
            <textarea
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder='paste JSONL — one {"type":"user",...} per line'
              aria-label="Paste Claude Code session JSONL"
              className="w-full h-32 bg-background border border-border rounded-md p-3 font-mono text-xs text-foreground resize-none focus:outline-none focus:border-primary"
            />
            <div className="flex items-center justify-between mt-3">
              <label className="flex items-center gap-2 font-mono text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={useAi}
                  onChange={(e) => setUseAi(e.target.checked)}
                  className="accent-primary"
                />
                run AI analysis (uses your key)
              </label>
              <button
                onClick={() => pasted.trim() && ingest(pasted, "pasted-session.jsonl")}
                disabled={busy || !pasted.trim()}
                className="font-mono text-xs px-4 py-2 rounded-md bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40"
              >
                {busy ? "analyzing…" : "analyze →"}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 font-mono text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="mt-12">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              sessions ({sessions.length})
            </h2>
            {sessions.length > 0 && (
              <button
                onClick={() => {
                  if (confirm("Delete all stored sessions?")) {
                    localStorage.removeItem("ccx:sessions:v1");
                    setSessions([]);
                  }
                }}
                className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-destructive"
              >
                clear all
              </button>
            )}
          </div>
          {sessions.length === 0 ? (
            <div className="font-mono text-xs text-muted-foreground py-8 text-center border border-dashed border-border rounded-lg">
              no sessions yet
            </div>
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-4 rounded-lg border border-border/60 bg-card/50 px-4 py-3 hover:border-primary/40 transition-colors"
                >
                  <Link
                    to="/session/$id"
                    params={{ id: s.id }}
                    className="flex-1 min-w-0 flex items-center gap-4"
                  >
                    <div className="font-mono text-xs text-primary w-12 text-right">
                      {s.analysis.scores.overall}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-sm text-foreground truncate">{s.name}</div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {s.analysis.session.turnCount} turns ·{" "}
                        {s.analysis.tokens.totalInput.toLocaleString()} in ·{" "}
                        {s.analysis.tools.totalCalls} tools ·{" "}
                        {new Date(s.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </Link>
                  <button
                    onClick={() => onRemove(s.id)}
                    className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-destructive"
                  >
                    delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
