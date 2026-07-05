import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseTranscript, __test as P } from "../src/parse.js";

// Build a JSONL transcript on disk from record objects and return its path.
function fixture(records) {
  const dir = mkdtempSync(join(tmpdir(), "absolutely-"));
  const path = join(dir, "session.jsonl");
  writeFileSync(path, records.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
  return { path, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

const EM = String.fromCodePoint(0x2014);

function assistant(blocks, ts = "2026-06-01T10:00:00Z") {
  return { type: "assistant", timestamp: ts, cwd: "/Users/x/proj", sessionId: "s1", message: { role: "assistant", model: "claude-opus-4-8", content: blocks } };
}
function userPrompt(text, ts = "2026-06-01T09:59:00Z") {
  return { type: "user", timestamp: ts, cwd: "/Users/x/proj", sessionId: "s1", message: { role: "user", content: text } };
}
function userToolResult(ts = "2026-06-01T10:00:30Z") {
  return { type: "user", timestamp: ts, sessionId: "s1", message: { role: "user", content: [{ type: "tool_result", content: "ok" }] } };
}

test("parseTranscript extracts assistant text, thinking, and tool_use as separate events", () => {
  const { path, cleanup } = fixture([
    assistant([
      { type: "thinking", thinking: "hmm" },
      { type: "text", text: "Here you go." },
      { type: "tool_use", name: "Bash", input: { command: "ls" } },
    ]),
  ]);
  const { events } = parseTranscript(path);
  cleanup();
  assert.deepEqual(events.map((e) => e.kind), ["thinking", "assistantText", "tool"]);
  assert.equal(events[1].text, "Here you go.");
  assert.equal(events[2].name, "Bash");
});

test("a user string is a prompt; an array of tool_result blocks is NOT a prompt", () => {
  const { path, cleanup } = fixture([userPrompt("fix the bug"), userToolResult()]);
  const { events } = parseTranscript(path);
  cleanup();
  const prompts = events.filter((e) => e.kind === "userPrompt");
  assert.equal(prompts.length, 1, "only the typed string counts as a human prompt");
  assert.equal(prompts[0].text, "fix the bug");
});

test("Edit line deltas are derived from old/new string newline counts", () => {
  const ev = P.toolEvent({ name: "Edit", input: { file_path: "/a/b.js", old_string: "one\ntwo", new_string: "1\n2\n3\n4" } });
  assert.equal(ev.file, "/a/b.js");
  assert.equal(ev.linesRemoved, 2);
  assert.equal(ev.linesAdded, 4);
});

test("Write counts its content lines as additions", () => {
  const ev = P.toolEvent({ name: "Write", input: { file_path: "/a/c.js", content: "a\nb\nc" } });
  assert.equal(ev.linesAdded, 3);
  assert.equal(ev.linesRemoved, 0);
});

test("MultiEdit sums deltas across all edits", () => {
  const ev = P.toolEvent({ name: "MultiEdit", input: { file_path: "/a/d.js", edits: [
    { old_string: "x", new_string: "x\ny" },
    { old_string: "p\nq", new_string: "p" },
  ] } });
  assert.equal(ev.linesAdded, 2 + 1);
  assert.equal(ev.linesRemoved, 1 + 2);
});

test("malformed and non-message lines are skipped, not thrown", () => {
  const dir = mkdtempSync(join(tmpdir(), "absolutely-"));
  const path = join(dir, "s.jsonl");
  writeFileSync(
    path,
    [
      "{not valid json",
      JSON.stringify({ type: "custom-title", title: "x" }),
      JSON.stringify(assistant([{ type: "text", text: `with an ${EM} dash` }])),
      "",
    ].join("\n"),
    "utf8",
  );
  const { events } = parseTranscript(path);
  rmSync(dir, { recursive: true, force: true });
  assert.equal(events.length, 1);
  assert.equal(events[0].kind, "assistantText");
});

test("a missing file yields empty events instead of throwing", () => {
  const { events } = parseTranscript("/no/such/file.jsonl");
  assert.deepEqual(events, []);
});

test("lineCount handles empty and undefined", () => {
  assert.equal(P.lineCount(""), 0);
  assert.equal(P.lineCount(undefined), 0);
  assert.equal(P.lineCount("a"), 1);
  assert.equal(P.lineCount("a\nb\n"), 3);
});
