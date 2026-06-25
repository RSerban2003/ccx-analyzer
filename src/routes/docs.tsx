import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/docs")({
  head: () => ({
    meta: [
      { title: "Docs — ccx analyzer" },
      { name: "description", content: "HTTP API, CLI, and self-host instructions for ccx, the Claude Code session analyzer." },
      { property: "og:title", content: "Docs — ccx analyzer" },
      { property: "og:description", content: "Use ccx via UI, HTTP API (/api/public/analyze, /export), or CLI. Same deterministic engine, opt-in AI with your own key." },
      { property: "og:url", content: "https://ccx-analyzer.lovable.app/docs" },
    ],
    links: [{ rel: "canonical", href: "https://ccx-analyzer.lovable.app/docs" }],
  }),
  component: DocsPage,
});

function DocsPage() {
  return (
    <AppShell>
      <div className="max-w-3xl mx-auto px-6 py-10 space-y-8">
        <header>
          <h1 className="font-mono text-xl text-foreground">docs</h1>
          <p className="font-mono text-xs text-muted-foreground mt-2">
            ccx is fully usable as a UI, an HTTP API, or a CLI. Same deterministic engine
            everywhere. AI analysis is opt-in and uses your own key.
          </p>
        </header>

        <Section title="HTTP API">
          <p className="font-mono text-xs text-muted-foreground mb-3">
            All endpoints are stateless and accept JSON. Hosted at{" "}
            <code className="text-primary">/api/public/*</code>. CORS is open so you can call from
            any origin (or curl).
          </p>
          <Endpoint
            method="POST"
            path="/api/public/analyze"
            body={`{
  "jsonl": "<raw JSONL>",
  "sessionId": "optional-name",
  "ai": {                          // optional
    "apiKey": "sk-…",
    "model": "gpt-4o-mini",
    "baseUrl": "https://api.openai.com/v1"
  }
}`}
            returns="Analysis (full schema, AI block if requested)"
          />
          <Endpoint
            method="POST"
            path="/api/public/analyze/metrics"
            body={`{ "jsonl": "<raw JSONL>", "sessionId": "optional" }`}
            returns="Deterministic Analysis (no AI call, no API key needed)"
          />
          <Endpoint
            method="POST"
            path="/api/public/export"
            body={`{ "analysis": { ...Analysis }, "format": "json" | "csv" | "md" }`}
            returns="Downloadable report in the requested format"
          />
          <Endpoint method="GET" path="/api/public/health" returns='{ "ok": true, … }' />
        </Section>

        <Section title="CLI">
          <p className="font-mono text-xs text-muted-foreground mb-3">
            The repo ships a Node CLI that imports the same analyzer — no network needed unless you
            pass <code className="text-primary">--ai</code>.
          </p>
          <Code>{`# from a cloned repo
node ./bin/ccx.mjs analyze ~/.claude/projects/<dir>/<session>.jsonl --out report.json
node ./bin/ccx.mjs analyze session.jsonl --format md > report.md
node ./bin/ccx.mjs analyze session.jsonl --ai --key $OPENAI_API_KEY --model gpt-4o-mini
node ./bin/ccx.mjs watch ~/.claude/projects --out ./reports`}</Code>
        </Section>

        <Section title="Self-host">
          <p className="font-mono text-xs text-muted-foreground mb-3">
            Stateless single deploy. Targets Cloudflare Workers free tier out of the box; runs
            equally well locally.
          </p>
          <Code>{`git clone <repo>
bun install
bun run dev       # http://localhost:8080
bun run build     # production bundle`}</Code>
          <p className="font-mono text-xs text-muted-foreground mt-3">
            No database. No auth. No server-side secrets. You can also use ccx as just an HTTP API
            and skip the UI entirely.
          </p>
        </Section>

        <Section title="Programmatic use">
          <p className="font-mono text-xs text-muted-foreground mb-3">
            Import the analyzer directly in any TS/JS project:
          </p>
          <Code>{`import { analyzeSession } from "@/lib/analyzer";

const jsonl = await fs.readFile("session.jsonl", "utf8");
const result = await analyzeSession(jsonl, {
  sessionIdFallback: "my-session",
  ai: { apiKey: process.env.OPENAI_API_KEY!, model: "gpt-4o-mini" },
});
console.log(result.scores);`}</Code>
        </Section>

        <Section title="What's analyzed">
          <ul className="font-mono text-xs text-muted-foreground space-y-1 list-disc pl-5">
            <li>
              <strong className="text-foreground">Prompt structure</strong> — length, context
              markers, explicit goals, vagueness, type mix.
            </li>
            <li>
              <strong className="text-foreground">Token efficiency</strong> — input/output per
              turn, cumulative context, cache hits, estimated cost.
            </li>
            <li>
              <strong className="text-foreground">Tool use</strong> — calls per tool, error rate,
              retry loops, redundant reads, tool→edit ratio.
            </li>
            <li>
              <strong className="text-foreground">Outcome quality</strong> — positive/negative
              user reactions, assistant uncertainty, edit-then-revert.
            </li>
          </ul>
        </Section>
      </div>
    </AppShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-mono text-sm uppercase tracking-wider text-primary mb-3">{title}</h2>
      {children}
    </section>
  );
}

function Endpoint({
  method,
  path,
  body,
  returns,
}: {
  method: string;
  path: string;
  body?: string;
  returns: string;
}) {
  return (
    <div className="mb-4 rounded-lg border border-border/60 bg-card/40 p-3">
      <div className="flex items-center gap-3 mb-2">
        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-primary/20 text-primary">
          {method}
        </span>
        <code className="font-mono text-xs text-foreground">{path}</code>
      </div>
      {body && (
        <pre className="bg-background border border-border rounded p-2 text-[11px] text-foreground overflow-x-auto">
          {body}
        </pre>
      )}
      <div className="font-mono text-[10px] text-muted-foreground mt-2">→ {returns}</div>
    </div>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre className="bg-background border border-border rounded-md p-3 text-[11px] text-foreground overflow-x-auto font-mono">
      {children}
    </pre>
  );
}
