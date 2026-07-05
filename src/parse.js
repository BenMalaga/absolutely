import { readFileSync } from "node:fs";

// Parse a Claude Code JSONL transcript into a normalized, read-only event
// stream. We never mutate the file. Malformed lines are tolerated and skipped,
// because real transcripts contain partial writes and non-message bookkeeping
// records (custom-title, mode, attachment, queue-operation, etc.).

// Record shape recap (verified against real transcripts):
//   { type: "assistant", message: { role, content: Block[], model }, timestamp, cwd, ... }
//   { type: "user",      message: { role, content: string | Block[] }, timestamp, cwd, ... }
//   Block (assistant): { type: "thinking" } | { type: "text", text } | { type: "tool_use", name, input }
//   Block (user):      { type: "tool_result", ... }  (tool output, NOT a human prompt)

// Count newlines in a string the way an editor would (lines added/removed are
// derived from these), defending against undefined.
function lineCount(s) {
  if (!s) return 0;
  let n = 1;
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) === 10) n++;
  return n;
}

// Turn one assistant tool_use block into a normalized tool event, extracting the
// line-change signal for Edit / Write so the stats layer can total real churn.
function toolEvent(block) {
  const name = block.name || "unknown";
  const input = block.input || {};
  const ev = { kind: "tool", name, file: null, linesAdded: 0, linesRemoved: 0 };

  if (name === "Edit") {
    ev.file = input.file_path || null;
    ev.linesRemoved = lineCount(input.old_string);
    ev.linesAdded = lineCount(input.new_string);
  } else if (name === "MultiEdit" && Array.isArray(input.edits)) {
    ev.file = input.file_path || null;
    for (const e of input.edits) {
      ev.linesRemoved += lineCount(e.old_string);
      ev.linesAdded += lineCount(e.new_string);
    }
  } else if (name === "Write") {
    ev.file = input.file_path || null;
    ev.linesAdded = lineCount(input.content);
  }
  return ev;
}

// Parse a single transcript file into events. Returns { events, sessionId,
// transcriptPath } where events are the normalized stream below.
export function parseTranscript(path) {
  let raw;
  try {
    raw = readFileSync(path, "utf8");
  } catch {
    return { events: [], sessionId: null, transcriptPath: path };
  }
  const events = [];
  let sessionId = null;

  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let rec;
    try {
      rec = JSON.parse(trimmed);
    } catch {
      continue; // partial / corrupt line: skip, never throw
    }
    if (!rec || typeof rec !== "object") continue;
    if (rec.sessionId && !sessionId) sessionId = rec.sessionId;

    const ts = rec.timestamp || null;
    const cwd = rec.cwd || null;
    const msg = rec.message;

    if (rec.type === "assistant" && msg && Array.isArray(msg.content)) {
      for (const block of msg.content) {
        if (!block || typeof block !== "object") continue;
        if (block.type === "text") {
          events.push({ kind: "assistantText", text: block.text || "", ts, cwd, model: msg.model || null });
        } else if (block.type === "thinking") {
          events.push({ kind: "thinking", ts, cwd });
        } else if (block.type === "tool_use") {
          events.push({ ...toolEvent(block), ts, cwd });
        }
      }
    } else if (rec.type === "user" && msg) {
      // A real human prompt is a plain string. An array of tool_result blocks is
      // tool output flowing back in, NOT something the human typed.
      if (typeof msg.content === "string") {
        events.push({ kind: "userPrompt", text: msg.content, ts, cwd });
      } else if (Array.isArray(msg.content)) {
        const hasTextPrompt = msg.content.some((b) => b && b.type === "text" && typeof b.text === "string");
        if (hasTextPrompt) {
          const text = msg.content
            .filter((b) => b && b.type === "text")
            .map((b) => b.text)
            .join("\n");
          events.push({ kind: "userPrompt", text, ts, cwd });
        }
        // tool_result blocks are intentionally ignored as prompts.
      }
    }
  }

  return { events, sessionId: sessionId || pathSessionId(path), transcriptPath: path };
}

// Fall back to the filename stem as a session id when no record carried one.
function pathSessionId(path) {
  const base = path.split("/").pop() || path;
  return base.replace(/\.jsonl$/, "");
}

export const __test = { lineCount, toolEvent, pathSessionId };
