import type { Session, Turn, ToolCall } from "./types";

// Lenient JSONL parser for Claude Code session files.
// Claude Code writes one JSON object per line. Shape evolves; we accept several variants.
export function parseJsonl(jsonl: string, fallbackId = "session"): Session {
  const lines = jsonl.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const turns: Turn[] = [];
  let sessionId = fallbackId;
  let cwd: string | undefined;
  let startedAt: string | undefined;
  let endedAt: string | undefined;

  // For tool_use / tool_result pairing across turns
  const pendingToolCalls = new Map<string, { turnIdx: number; call: ToolCall }>();

  let turnIdx = 0;
  for (const raw of lines) {
    let obj: any;
    try {
      obj = JSON.parse(raw);
    } catch {
      continue;
    }

    // Pick up session metadata when present
    sessionId = obj.sessionId || obj.session_id || obj.uuid || sessionId;
    cwd = obj.cwd || obj.workingDirectory || cwd;
    const ts: string | undefined = obj.timestamp || obj.ts || obj.time;
    if (ts) {
      if (!startedAt) startedAt = ts;
      endedAt = ts;
    }

    // Claude Code entry shapes we handle:
    // 1) { type: "user", message: { role, content: string | [{type:"text"|"tool_result", ...}] } }
    // 2) { type: "assistant", message: { role, content: [{type:"text"|"tool_use", ...}], usage, model } }
    // 3) { type: "summary" | "system" | "meta" } — skipped
    const entryType: string | undefined = obj.type;
    const message = obj.message || obj.msg;

    if (!message && !obj.role && !obj.content) continue;
    const role: string = message?.role || obj.role || entryType || "user";
    if (role === "system" || entryType === "summary" || entryType === "meta") continue;

    const content = message?.content ?? obj.content;
    const usage = message?.usage || obj.usage;
    const model = message?.model || obj.model;

    let text = "";
    const toolCalls: ToolCall[] = [];

    if (typeof content === "string") {
      text = content;
    } else if (Array.isArray(content)) {
      for (const part of content) {
        if (!part || typeof part !== "object") continue;
        if (part.type === "text" && typeof part.text === "string") {
          text += (text ? "\n" : "") + part.text;
        } else if (part.type === "tool_use") {
          const call: ToolCall = {
            id: part.id,
            name: part.name ?? "unknown_tool",
            input: part.input,
          };
          toolCalls.push(call);
          if (part.id) pendingToolCalls.set(part.id, { turnIdx, call });
        } else if (part.type === "tool_result") {
          // Match back to the originating tool_use
          const id = part.tool_use_id || part.toolUseId || part.id;
          const resultText =
            typeof part.content === "string"
              ? part.content
              : Array.isArray(part.content)
                ? part.content
                    .map((c: any) => (typeof c?.text === "string" ? c.text : ""))
                    .join("\n")
                : "";
          const pending = id ? pendingToolCalls.get(id) : undefined;
          if (pending) {
            pending.call.resultText = resultText;
            pending.call.isError = Boolean(part.is_error || part.isError);
            pendingToolCalls.delete(id);
          }
          // Tool results don't form their own turn; skip.
          continue;
        }
      }
    }

    // Skip empty no-op user turns that only carried tool_results
    if (!text && toolCalls.length === 0 && role !== "assistant") continue;

    const turn: Turn = {
      index: turnIdx++,
      role: role === "assistant" ? "assistant" : role === "tool" ? "tool" : "user",
      ts,
      text,
      toolCalls: toolCalls.length ? toolCalls : undefined,
      model,
      inputTokens: usage?.input_tokens ?? usage?.inputTokens,
      outputTokens: usage?.output_tokens ?? usage?.outputTokens,
      cacheReadTokens: usage?.cache_read_input_tokens ?? usage?.cacheReadInputTokens,
      cacheCreateTokens:
        usage?.cache_creation_input_tokens ?? usage?.cacheCreationInputTokens,
    };
    turns.push(turn);
  }

  return {
    id: sessionId,
    source: "claude-code",
    cwd,
    startedAt,
    endedAt,
    turns,
  };
}
