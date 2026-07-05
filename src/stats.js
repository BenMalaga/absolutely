import { PATTERNS, countMatches, countCodepoint, EM_DASH_CODEPOINT } from "./lexicon.js";

// Aggregate a set of parsed transcripts into the Wrapped stats. Pure functions:
// feed it `{ events, sessionId }[]` and it returns a stats object. No I/O here,
// so the whole thing is trivially unit-testable.

const HOURS = ["12am", "1am", "2am", "3am", "4am", "5am", "6am", "7am", "8am", "9am", "10am", "11am", "12pm", "1pm", "2pm", "3pm", "4pm", "5pm", "6pm", "7pm", "8pm", "9pm", "10pm", "11pm"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Increment a counter inside a plain-object map.
function bump(map, key, by = 1) {
  if (!key) return;
  map[key] = (map[key] || 0) + by;
}

// Friendly basename for a file path, keeping one parent dir for context.
function shortFile(path) {
  if (!path) return null;
  const parts = path.split("/").filter(Boolean);
  if (parts.length <= 1) return path;
  return parts.slice(-2).join("/");
}

export function computeStats(transcripts) {
  const phrases = {};
  for (const p of PATTERNS) phrases[p.key] = 0;

  let emDashes = 0;
  let assistantWords = 0;
  let assistantMessages = 0;
  let thinkingBlocks = 0;
  let userPrompts = 0;
  let toolCalls = 0;
  let linesAdded = 0;
  let linesRemoved = 0;

  const toolCounts = {};
  const fileEdits = {};
  const hourCounts = new Array(24).fill(0);
  const dayCounts = new Array(7).fill(0);
  const projectCounts = {};

  let firstTs = null;
  let lastTs = null;

  // Per-session bookkeeping for "longest session" (by tool calls, a good proxy
  // for grind) and session count.
  const sessions = [];

  for (const t of transcripts) {
    let sToolCalls = 0;
    let sAssistantText = 0;
    let sStart = null;
    let sEnd = null;
    let sProject = null;

    for (const ev of t.events) {
      const ts = ev.ts ? new Date(ev.ts) : null;
      if (ts && !isNaN(ts)) {
        const ms = ts.getTime();
        if (firstTs === null || ms < firstTs) firstTs = ms;
        if (lastTs === null || ms > lastTs) lastTs = ms;
        if (sStart === null || ms < sStart) sStart = ms;
        if (sEnd === null || ms > sEnd) sEnd = ms;
        hourCounts[ts.getHours()]++;
        dayCounts[ts.getDay()]++;
      }
      if (ev.cwd && !sProject) sProject = ev.cwd;

      if (ev.kind === "assistantText") {
        assistantMessages++;
        sAssistantText++;
        const text = ev.text || "";
        assistantWords += text.split(/\s+/).filter(Boolean).length;
        emDashes += countCodepoint(text, EM_DASH_CODEPOINT);
        for (const p of PATTERNS) phrases[p.key] += countMatches(text, p.re);
      } else if (ev.kind === "thinking") {
        thinkingBlocks++;
      } else if (ev.kind === "userPrompt") {
        userPrompts++;
      } else if (ev.kind === "tool") {
        toolCalls++;
        sToolCalls++;
        bump(toolCounts, ev.name);
        if (ev.file) bump(fileEdits, ev.file);
        linesAdded += ev.linesAdded || 0;
        linesRemoved += ev.linesRemoved || 0;
      }
    }

    if (sProject) bump(projectCounts, sProject);
    sessions.push({
      sessionId: t.sessionId,
      project: sProject,
      toolCalls: sToolCalls,
      assistantMessages: sAssistantText,
      startMs: sStart,
      endMs: sEnd,
      durationMs: sStart != null && sEnd != null ? sEnd - sStart : 0,
    });
  }

  // Derive the superlative picks.
  const topPhrase = pickTop(phrases, PATTERNS);
  const busiestHour = argmax(hourCounts);
  const busiestDay = argmax(dayCounts);
  const mostEditedFile = topKey(fileEdits);
  const favoriteTool = topKey(toolCounts);
  const longestByTools = sessions.reduce((best, s) => (s.toolCalls > (best?.toolCalls ?? -1) ? s : best), null);
  const longestByTime = sessions.reduce((best, s) => (s.durationMs > (best?.durationMs ?? -1) ? s : best), null);

  return {
    sessionCount: transcripts.length,
    span: { firstTs, lastTs },
    totals: {
      assistantMessages,
      assistantWords,
      thinkingBlocks,
      userPrompts,
      toolCalls,
      linesAdded,
      linesRemoved,
      linesChanged: linesAdded + linesRemoved,
      emDashes,
    },
    phrases,
    topPhrase,
    favoriteTool: favoriteTool && { name: favoriteTool, count: toolCounts[favoriteTool] },
    mostEditedFile: mostEditedFile && { file: shortFile(mostEditedFile), fullPath: mostEditedFile, edits: fileEdits[mostEditedFile] },
    busiestHour: busiestHour.index >= 0 && { label: HOURS[busiestHour.index], count: busiestHour.value },
    busiestDay: busiestDay.index >= 0 && { label: DAYS[busiestDay.index], count: busiestDay.value },
    longestSession: longestByTools && {
      sessionId: longestByTools.sessionId,
      project: shortFile(longestByTools.project),
      toolCalls: longestByTools.toolCalls,
      assistantMessages: longestByTools.assistantMessages,
    },
    longestByTime: longestByTime && longestByTime.durationMs > 0 && {
      hours: Math.round((longestByTime.durationMs / 3600000) * 10) / 10,
      project: shortFile(longestByTime.project),
    },
    toolCounts,
  };
}

// Pick the most-used lexicon phrase, returning its label + count.
function pickTop(phrases, patterns) {
  let bestKey = null;
  let bestVal = -1;
  for (const p of patterns) {
    const v = phrases[p.key] || 0;
    if (v > bestVal) {
      bestVal = v;
      bestKey = p.key;
    }
  }
  if (!bestKey || bestVal <= 0) return null;
  const meta = patterns.find((p) => p.key === bestKey);
  return { key: bestKey, label: meta.label, count: bestVal };
}

// Index + value of the max in a numeric array (-1 / 0 when empty).
function argmax(arr) {
  let idx = -1;
  let val = 0;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] > val) {
      val = arr[i];
      idx = i;
    }
  }
  return { index: idx, value: val };
}

// Key with the largest value in an object map.
function topKey(map) {
  let bestKey = null;
  let bestVal = -1;
  for (const k of Object.keys(map)) {
    if (map[k] > bestVal) {
      bestVal = map[k];
      bestKey = k;
    }
  }
  return bestVal > 0 ? bestKey : null;
}

export const __test = { pickTop, argmax, topKey, shortFile };
