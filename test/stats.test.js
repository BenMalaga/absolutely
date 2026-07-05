import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStats } from "../src/stats.js";
import { countMatches, countCodepoint, EM_DASH_CODEPOINT, ABSOLUTELY_RIGHT, APOLOGY, TESTS_PASS, PRAISE } from "../src/lexicon.js";

const EM = String.fromCodePoint(EM_DASH_CODEPOINT);

// Helpers to assemble normalized event streams (the shape parse.js emits).
function aText(text, ts = "2026-06-01T14:00:00Z", cwd = "/Users/x/proj") {
  return { kind: "assistantText", text, ts, cwd };
}
function tool(name, extra = {}, ts = "2026-06-01T14:00:00Z", cwd = "/Users/x/proj") {
  return { kind: "tool", name, file: null, linesAdded: 0, linesRemoved: 0, ts, cwd, ...extra };
}
function transcript(events, sessionId = "s1") {
  return { events, sessionId };
}

test("the lexicon counts em-dashes from real assistant text", () => {
  const text = `First clause ${EM} second clause ${EM} third.`;
  assert.equal(countCodepoint(text, EM_DASH_CODEPOINT), 2);
});

test('"you\'re absolutely right" matches its variants and nothing spurious', () => {
  assert.equal(countMatches("You're absolutely right about that.", ABSOLUTELY_RIGHT), 1);
  assert.equal(countMatches("you are absolutely right, and also", ABSOLUTELY_RIGHT), 1);
  assert.equal(countMatches("that is right", ABSOLUTELY_RIGHT), 0);
});

test("apology, tests-pass, and praise patterns fire on their tics", () => {
  assert.equal(countMatches("I apologize, my mistake.", APOLOGY), 2); // "I apologize" + "my mistake"
  assert.equal(countMatches("All tests pass now. The suite passes.", TESTS_PASS), 2);
  assert.equal(countMatches("Perfect! That's excellent.", PRAISE), 2);
});

test("computeStats totals em-dashes, tool calls, and line churn across sessions", () => {
  const stats = computeStats([
    transcript([
      aText(`done ${EM} truly ${EM} done`),
      tool("Edit", { file: "/Users/x/proj/a.js", linesAdded: 5, linesRemoved: 2 }),
      tool("Bash"),
    ]),
    transcript([
      aText(`one more ${EM} thing`),
      tool("Write", { file: "/Users/x/proj/b.js", linesAdded: 10, linesRemoved: 0 }),
    ]),
  ]);
  assert.equal(stats.totals.emDashes, 3);
  assert.equal(stats.totals.toolCalls, 3);
  assert.equal(stats.totals.linesAdded, 15);
  assert.equal(stats.totals.linesRemoved, 2);
  assert.equal(stats.totals.linesChanged, 17);
  assert.equal(stats.sessionCount, 2);
});

test("most-edited file is the one touched most often", () => {
  const stats = computeStats([
    transcript([
      tool("Edit", { file: "/Users/x/proj/hot.js", linesAdded: 1 }),
      tool("Edit", { file: "/Users/x/proj/hot.js", linesAdded: 1 }),
      tool("Edit", { file: "/Users/x/proj/cold.js", linesAdded: 1 }),
    ]),
  ]);
  assert.equal(stats.mostEditedFile.file, "proj/hot.js");
  assert.equal(stats.mostEditedFile.edits, 2);
});

test("favorite tool is the most-called tool", () => {
  const stats = computeStats([
    transcript([tool("Bash"), tool("Bash"), tool("Bash"), tool("Read"), tool("Edit")]),
  ]);
  assert.equal(stats.favoriteTool.name, "Bash");
  assert.equal(stats.favoriteTool.count, 3);
});

test("busiest hour reflects timestamps", () => {
  const stats = computeStats([
    transcript([
      aText("a", "2026-06-01T03:00:00Z"),
      aText("b", "2026-06-01T03:30:00Z"),
      aText("c", "2026-06-01T09:00:00Z"),
    ]),
  ]);
  // 03:00Z and 03:30Z share an hour bucket in local time; assert it beats the single 09:00 event.
  assert.ok(stats.busiestHour, "a busiest hour was selected");
  assert.ok(stats.busiestHour.count >= 2);
});

test("topPhrase picks the most-used lexicon entry", () => {
  const stats = computeStats([
    transcript([
      aText("You're absolutely right. You're absolutely right again."),
      aText("Perfect."),
    ]),
  ]);
  assert.equal(stats.topPhrase.key, "absolutelyRight");
  assert.equal(stats.topPhrase.count, 2);
});

test("empty input produces zeroed stats, not a crash", () => {
  const stats = computeStats([]);
  assert.equal(stats.totals.toolCalls, 0);
  assert.equal(stats.totals.emDashes, 0);
  assert.equal(stats.topPhrase, null);
  assert.equal(stats.sessionCount, 0);
});

test("longest session is the one with the most tool calls", () => {
  const stats = computeStats([
    transcript([tool("Bash"), tool("Read")], "short"),
    transcript([tool("Bash"), tool("Read"), tool("Edit"), tool("Write")], "long"),
  ]);
  assert.equal(stats.longestSession.sessionId, "long");
  assert.equal(stats.longestSession.toolCalls, 4);
});
