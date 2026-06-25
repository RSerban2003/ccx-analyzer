#!/usr/bin/env bun
/**
 * ccx CLI — analyze Claude Code session JSONL locally.
 *
 *   bun ./bin/ccx.ts analyze <file.jsonl>          [--format json|csv|md] [--out path]
 *   bun ./bin/ccx.ts analyze <file.jsonl> --ai --key $KEY --model gpt-4o-mini [--base-url url]
 *   bun ./bin/ccx.ts watch <dir>                   [--out reports/]
 *
 * Runs the same engine as the web UI / HTTP API. No network unless --ai is set.
 */
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { join, basename, resolve, extname } from "node:path";
import { analyzeSession, exportAnalysis, type ExportFormat } from "../src/lib/analyzer";

type Args = Record<string, string | boolean | undefined> & { _: string[] };

function parseArgs(argv: string[]): Args {
  const out: Args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) out[key] = true;
      else {
        out[key] = next;
        i++;
      }
    } else {
      out._.push(a);
    }
  }
  return out;
}

function usage(): never {
  console.error(
    `ccx — Claude Code session analyzer

Usage:
  bun ./bin/ccx.ts analyze <file.jsonl> [--format json|csv|md] [--out path]
                                        [--ai --key KEY --model MODEL [--base-url URL]]
  bun ./bin/ccx.ts watch <dir> [--out reports/] [--format json|md]
`,
  );
  process.exit(2);
}

async function runAnalyze(file: string, args: Args) {
  const jsonl = readFileSync(file, "utf8");
  const ai = args.ai
    ? {
        apiKey: String(args.key ?? process.env.OPENAI_API_KEY ?? process.env.LOVABLE_API_KEY ?? ""),
        model: String(args.model ?? "gpt-4o-mini"),
        baseUrl: args["base-url"] ? String(args["base-url"]) : undefined,
      }
    : undefined;
  if (ai && !ai.apiKey) {
    console.error("error: --ai set but no --key or OPENAI_API_KEY provided");
    process.exit(1);
  }
  const analysis = await analyzeSession(jsonl, {
    sessionIdFallback: basename(file, extname(file)),
    ai,
  });
  const format = (args.format as ExportFormat) || "json";
  const out = exportAnalysis(analysis, format);
  if (args.out) {
    const target = String(args.out);
    mkdirSync(resolve(target, ".."), { recursive: true });
    writeFileSync(target, out.body);
    console.error(`wrote ${target}`);
  } else {
    process.stdout.write(out.body);
    if (format !== "json") process.stdout.write("\n");
  }
}

async function runWatch(dir: string, args: Args) {
  const outDir = String(args.out ?? "./reports");
  const format = (args.format as ExportFormat) || "json";
  mkdirSync(outDir, { recursive: true });

  function* walk(p: string): Generator<string> {
    for (const name of readdirSync(p)) {
      const fp = join(p, name);
      const s = statSync(fp);
      if (s.isDirectory()) yield* walk(fp);
      else if (fp.endsWith(".jsonl")) yield fp;
    }
  }

  for (const fp of walk(dir)) {
    try {
      const jsonl = readFileSync(fp, "utf8");
      const analysis = await analyzeSession(jsonl, {
        sessionIdFallback: basename(fp, ".jsonl"),
      });
      const out = exportAnalysis(analysis, format);
      const target = join(outDir, out.filename);
      writeFileSync(target, out.body);
      console.error(`✓ ${fp} → ${target} (score ${analysis.scores.overall})`);
    } catch (e) {
      console.error(`✗ ${fp}: ${(e as Error).message}`);
    }
  }
}

const args = parseArgs(process.argv.slice(2));
const [cmd, target] = args._;
if (!cmd || !target) usage();

if (cmd === "analyze") await runAnalyze(target, args);
else if (cmd === "watch") await runWatch(target, args);
else usage();
