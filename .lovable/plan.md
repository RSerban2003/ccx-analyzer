# Claude Code Session Analyzer — lean, self-hostable

A small open-source tool that analyzes Claude Code session JSONL files for prompt structure, token efficiency, tool-use patterns, and outcome quality. Deterministic by default, AI analysis opt-in with your own API key, fully usable via UI **or** programmatic API. Designed to be deployable for free (or run entirely locally) with zero backend state.

## Principles

- **Stateless** — no database, no auth, no accounts. Sessions live in the user's browser (localStorage) or in their own files when run via CLI.
- **Free to host** — single TanStack Start app deployable to Cloudflare Workers free tier, or `git clone && bun run dev` locally, or just consume the npm package.
- **BYO key** — AI analysis is optional; user pastes their own API key (OpenAI / Anthropic / OpenRouter / Gemini compatible). Key stays in the browser (localStorage) or env var (CLI).
- **Same engine everywhere** — UI, CLI, and HTTP API all call the same pure analyzer functions.

## Repo layout (monorepo, single deployable)

```text
/
├── packages/
│   └── analyzer/              # pure TS library, zero deps beyond zod
│       ├── parse.ts           # JSONL → normalized Session
│       ├── metrics/
│       │   ├── prompts.ts
│       │   ├── tokens.ts
│       │   ├── tools.ts
│       │   └── outcomes.ts
│       ├── ai.ts              # optional AI analysis (BYO key, OpenAI-compatible)
│       ├── export.ts          # JSON / CSV / Markdown report
│       └── index.ts           # public API
├── apps/
│   ├── web/                   # this TanStack Start app (UI + HTTP API)
│   └── cli/                   # `npx ccx analyze <file>` — runs analyzer locally
└── README.md                  # self-host instructions
```

The analyzer package is publishable to npm so it can be imported directly:
`import { analyzeSession } from "@ccx/analyzer"`.

## Web app surface (TanStack Start)

### UI routes
- `/` — drop zone + paste area for JSONL, sessions list (localStorage), link to docs
- `/session/$id` — analytics dashboard for one session (scores, timeline, prompts, tools tabs)
- `/settings` — paste/clear BYO API key, choose model, choose endpoint (defaults: OpenAI), export format
- `/docs` — API usage + CLI usage

### HTTP API (stateless, no auth — runs against the request body)
All endpoints under `/api/public/*` so they work on a deployed instance without auth gating:
- `POST /api/public/analyze` — body: `{ jsonl: string, ai?: { apiKey, model, baseUrl } }` → returns full analysis JSON. AI block runs server-side only if `ai` is provided; the key is used for that request and discarded.
- `POST /api/public/analyze/metrics` — deterministic-only, no AI
- `POST /api/public/export` — body: `{ analysis, format: "json"|"csv"|"md" }` → returns formatted report
- `GET /api/public/health` — sanity check

The web app's UI calls these same endpoints, so users can fork the deploy and integrate from any ecosystem (curl, Python, n8n, another agent, etc.).

## CLI surface

```bash
npx @ccx/cli analyze ~/.claude/projects/<project>/<session>.jsonl --out report.json
npx @ccx/cli analyze session.jsonl --ai --key $OPENAI_API_KEY --model gpt-5-mini
npx @ccx/cli watch ~/.claude/projects/ --out ./reports/    # batch all sessions
npx @ccx/cli export report.json --format md > report.md
```

Same analyzer package powers it — no network calls unless `--ai` is set.

## Analyzer engine (deterministic)

Input: Claude Code JSONL (user / assistant / tool_use / tool_result entries).

Normalized `Session` shape, then computes:
- **Prompt structure** — avg/median prompt length, has-context %, has-explicit-goal %, type breakdown (instruction/question/clarification/command), vague-prompt heuristics (regex + length)
- **Token efficiency** — input/output tokens per turn (from API usage fields where present, otherwise estimated via gpt-tokenizer), cumulative context growth, redundant file reads, estimated cost per provider price table
- **Tool-use patterns** — call counts per tool, retry/error loops (same tool ≥3× with errors), wasted calls (re-read same file), tool→edit ratio
- **Outcome quality** — turns-to-completion proxy, sentiment markers in user replies ("works", "still broken", "try again"), assistant uncertainty markers, edit-then-revert detection

Output: a single typed `Analysis` object (Zod schema) — same shape for UI, API, CLI.

## Optional AI analysis (BYO key)

- Calls any OpenAI-compatible `/v1/chat/completions` endpoint
- User-supplied: `apiKey`, `model`, optional `baseUrl` (default `https://api.openai.com/v1`)
- Sends a **condensed** session summary (not raw JSONL) to control token cost
- Returns structured JSON (Zod-validated) with: prompt-structure score + 3 fixes, efficiency score + top 3 waste examples, tool-use score + flagged loops, outcome score + one before/after prompt rewrite
- In the web app, the API key is sent only on the analyze request and never stored server-side; in the browser it lives in localStorage only

## Export

- JSON (raw `Analysis` object)
- CSV (per-turn rows)
- Markdown report (human-readable summary)
- Available from UI button, `/api/public/export`, and CLI

## Design

Terminal-inspired analyst tool: dark slate background (#0B0F14), JetBrains Mono for code/prompts, Inter for UI, single electric-lime (#B6FF3C) accent for scores, ring-progress score cards, no purple gradients.

## What this plan deliberately does **not** include

- No Lovable Cloud / Supabase / database
- No auth, no accounts, no Lovable AI Gateway (would require a server-side key — conflicts with "free to host, BYO key")
- No live terminal hookup — Claude Code has no streaming API; users feed in the JSONL files Claude Code already writes to `~/.claude/projects/`
- No cross-session comparison in v1 (analyzer output is exportable, so this can live downstream)

## Open assumption

Claude Code writes session transcripts as JSONL to `~/.claude/projects/<encoded-cwd>/<session-id>.jsonl`. The parser will accept that format plus a documented "normalized" schema so other agent tools could feed in too. If the on-disk format differs in your install, the CLI's `--format` flag will let you point at a custom parser.