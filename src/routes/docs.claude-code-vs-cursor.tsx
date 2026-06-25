import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/docs/claude-code-vs-cursor")({
  head: () => ({
    meta: [
      { title: "Claude Code vs Cursor: What Claude Code Can Do That Cursor Can't" },
      {
        name: "description",
        content:
          "A terminal-first comparison of Claude Code and Cursor: session transcripts, deterministic analysis, local-first execution, tool-use patterns, and where each tool wins.",
      },
      { property: "og:title", content: "Claude Code vs Cursor — Terminal-Native vs IDE-Centric AI Coding" },
      {
        property: "og:description",
        content:
          "What Claude Code can do that Cursor can't: inspectable JSONL transcripts, local agent loops, deterministic prompt analysis, and scriptable pipelines.",
      },
      { name: "keywords", content: "claude code vs cursor, what can claude code do that cursor cant, claude code, cursor, AI coding tools comparison" },
    ],
  }),
  component: ComparisonPage,
});

function ComparisonPage() {
  return (
    <AppShell>
      <article className="max-w-3xl mx-auto px-6 py-10 space-y-10 font-mono text-sm text-muted-foreground">
        <header className="space-y-3">
          <p className="text-xs text-primary">comparison guide</p>
          <h1 className="text-2xl text-foreground leading-tight">
            Claude Code vs Cursor: what Claude Code can do that Cursor can't
          </h1>
          <p className="text-xs">
            Both ship agentic coding. They live in different places. Cursor is an IDE with an
            inline agent. Claude Code is a terminal process you can pipe, log, replay, and analyze.
            That difference is the whole story.
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-base text-foreground">TL;DR</h2>
          <ul className="list-disc pl-5 space-y-1 text-xs">
            <li>Cursor is best when you want chat next to your cursor with diffs in the editor.</li>
            <li>
              Claude Code is best when you want a terminal-native agent loop you can script, hook
              into CI, transcript, and feed back into other tools.
            </li>
            <li>
              Only Claude Code emits a structured session transcript (JSONL under{" "}
              <code className="text-primary">~/.claude/projects/</code>) that you can analyze for
              prompt quality, token efficiency, and tool-use patterns — which is exactly what{" "}
              <Link to="/" className="text-primary underline">ccx</Link> does.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-base text-foreground">Feature comparison</h2>
          <div className="overflow-x-auto border border-border rounded">
            <table className="w-full text-xs">
              <thead className="bg-card text-foreground">
                <tr>
                  <th className="text-left p-3 border-b border-border">Capability</th>
                  <th className="text-left p-3 border-b border-border">Claude Code</th>
                  <th className="text-left p-3 border-b border-border">Cursor</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.cap} className="border-b border-border/50 last:border-0">
                    <td className="p-3 align-top text-foreground">{r.cap}</td>
                    <td className="p-3 align-top">{r.cc}</td>
                    <td className="p-3 align-top">{r.cur}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base text-foreground">
            What Claude Code can do that Cursor can't
          </h2>

          <Block
            title="1. Emit a full, inspectable session transcript"
            body="Every Claude Code run is appended to JSONL files on disk. Each line is a typed event: user prompt, assistant turn, tool call, tool result, token usage. You can grep them, diff them, replay them, ship them to a teammate, or pipe them into an analyzer like ccx. Cursor's chat history lives behind the IDE — there is no equivalent on-disk, schema-stable artifact you can script against."
          />

          <Block
            title="2. Run as a headless, scriptable process"
            body="Claude Code is a terminal command. That means cron jobs, git hooks, CI steps, Makefile targets, tmux panes, SSH into a remote box. Cursor is an Electron IDE — useful at your desk, not useful inside a pipeline. If your workflow is 'on every PR, run an agent against the diff', Claude Code is the one that fits."
          />

          <Block
            title="3. Local-first execution with no editor coupling"
            body="Claude Code edits files via tools (Read, Edit, Bash) the same way you would. The state of the world is your filesystem, not an editor buffer. You can run it against a repo you've never opened in any IDE, on a server with no GUI, inside a container. Cursor assumes you are inside Cursor."
          />

          <Block
            title="4. Deterministic post-hoc analysis"
            body="Because the transcript is structured, you can compute deterministic metrics on it without re-running the agent: average prompt length, vague-prompt ratio, retry loops on the same tool, redundant file reads, token growth per turn, cost per session. ccx does this in pure TypeScript with no AI call required. Cursor exposes none of this."
          />

          <Block
            title="5. Bring-your-own tooling and hooks"
            body="Claude Code lets you wire in MCP servers, custom slash commands, and project-level CLAUDE.md context that travels with the repo. The agent's behavior is configured by files in the repo, not settings in an app. Cursor has rules files too, but the agent surface (chat, composer, tab) is fixed and IDE-bound."
          />

          <Block
            title="6. Be analyzed and improved over time"
            body="When prompts and tool calls are just lines in a file, you can measure yourself. Which of your prompts caused the most retries? Which tasks burned the most tokens? Where did the agent loop? That feedback loop only exists when the transcript exists — which is the gap ccx fills for Claude Code users."
          />
        </section>

        <section className="space-y-3">
          <h2 className="text-base text-foreground">Where Cursor wins</h2>
          <ul className="list-disc pl-5 space-y-1 text-xs">
            <li>Inline edits and diffs you accept/reject visually in the editor.</li>
            <li>Tab autocomplete that feels native to the typing flow.</li>
            <li>Lower friction for people who live inside an IDE all day.</li>
            <li>
              Multi-file composer with a UI made for reviewing changes, not just reading a terminal
              log.
            </li>
          </ul>
          <p className="text-xs">
            They are not mutually exclusive. Plenty of people use Cursor for tight inline edits and
            Claude Code for longer autonomous tasks, then analyze the Claude Code runs.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base text-foreground">Try it on your own sessions</h2>
          <p className="text-xs">
            If you already use Claude Code, you have weeks of JSONL transcripts on disk right now.
            Drop one into{" "}
            <Link to="/" className="text-primary underline">ccx</Link>{" "}
            to see prompt structure, token efficiency, and tool-use patterns scored deterministically —
            no API key required. Or read the{" "}
            <Link to="/docs" className="text-primary underline">docs</Link> for the HTTP API and CLI.
          </p>
        </section>
      </article>
    </AppShell>
  );
}

const ROWS = [
  {
    cap: "Surface",
    cc: "Terminal / headless process",
    cur: "Electron IDE",
  },
  {
    cap: "Session transcript",
    cc: "JSONL files on disk, per project",
    cur: "In-app chat history, not scriptable",
  },
  {
    cap: "Scriptable in CI / cron",
    cc: "Yes — it's a CLI",
    cur: "Not really",
  },
  {
    cap: "Runs on a headless server",
    cc: "Yes",
    cur: "No (GUI required)",
  },
  {
    cap: "Inline diffs in editor",
    cc: "No — edits files directly",
    cur: "Yes",
  },
  {
    cap: "Tab autocomplete",
    cc: "No",
    cur: "Yes",
  },
  {
    cap: "MCP / custom tools",
    cc: "First-class",
    cur: "Supported, IDE-scoped",
  },
  {
    cap: "Post-hoc prompt analysis",
    cc: "Yes (via transcripts + ccx)",
    cur: "No public artifact to analyze",
  },
  {
    cap: "Best for",
    cc: "Autonomous tasks, pipelines, audits",
    cur: "Tight inline edits while typing",
  },
];

function Block({ title, body }: { title: string; body: string }) {
  return (
    <div className="border border-border rounded p-4 space-y-2">
      <h3 className="text-foreground text-sm">{title}</h3>
      <p className="text-xs leading-relaxed">{body}</p>
    </div>
  );
}
