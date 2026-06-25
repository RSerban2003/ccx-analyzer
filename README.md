# ccx — Claude Code Session Analyzer

**[Live demo → ccx-analyzer.lovable.app](https://ccx-analyzer.lovable.app)**

Lean, free, self-hostable analyzer for [Claude Code](https://docs.anthropic.com/claude/docs/claude-code) session transcripts. Deterministic analytics by default. AI analysis optional (bring your own key). UI, HTTP API, and CLI — all powered by the same engine.

## What it does

Feed it a Claude Code session JSONL file (Claude Code writes them to `~/.claude/projects/<dir>/<id>.jsonl`) and it scores four axes 0–100:

- **Prompt structure** — length, context, explicit goals, vague-prompt detection
- **Token efficiency** — input/output per turn, cumulative context, cache, estimated cost
- **Tool use** — calls per tool, error/retry loops, redundant reads
- **Outcome quality** — positive/negative user reactions, uncertainty, edit-then-revert

Exports to JSON, CSV, or Markdown.

## Use it three ways

### 1. UI

```bash
bun install
bun run dev
# open http://localhost:8080
```

Drop a `.jsonl` file or paste contents. Everything lives in your browser (localStorage). Optional AI analysis uses a key you paste in Settings — it never leaves your browser except in the analysis request itself.

### 2. HTTP API (stateless)

Deploy the app anywhere (Cloudflare Workers free tier works) and call:

```bash
curl -X POST https://your-deploy.example.com/api/public/analyze/metrics \
  -H 'content-type: application/json' \
  -d "{\"jsonl\": $(jq -Rs . < session.jsonl)}"
```

Endpoints (all CORS-open, no auth):

- `POST /api/public/analyze` — deterministic + optional AI (`{ jsonl, ai: { apiKey, model, baseUrl? } }`)
- `POST /api/public/analyze/metrics` — deterministic only, no key needed
- `POST /api/public/export` — `{ analysis, format: "json"|"csv"|"md" }` → file
- `GET  /api/public/health`

### 3. CLI

```bash
bun ./bin/ccx.ts analyze ~/.claude/projects/<dir>/<id>.jsonl --format md --out report.md
bun ./bin/ccx.ts analyze session.jsonl --ai --key $OPENAI_API_KEY --model gpt-4o-mini
bun ./bin/ccx.ts watch ~/.claude/projects --out ./reports --format json
```

Pure local — no network unless `--ai` is set.

## Programmatic

```ts
import { analyzeSession } from "@/lib/analyzer";
const result = await analyzeSession(jsonl, {
  ai: { apiKey: process.env.OPENAI_API_KEY!, model: "gpt-4o-mini" },
});
```

## Principles

- **Stateless** — no DB, no auth, no accounts
- **Free to host** — single deploy, Workers-compatible
- **BYO key** — AI is optional, key stays in your browser / env
- **One engine** — UI, API, and CLI share the same code

## License

MIT.
