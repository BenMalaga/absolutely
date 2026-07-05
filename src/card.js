import { headline, superlative, statLines } from "./roast.js";

// Terminal + JSON rendering. ANSI is gated on isTTY exactly like the sibling
// tools, so piping to a file or another program yields clean text.

const isTTY = Boolean(process.stdout.isTTY);
const C = isTTY
  ? { reset: "\x1b[0m", bold: "\x1b[1m", dim: "\x1b[2m", magenta: "\x1b[35m", cyan: "\x1b[36m", green: "\x1b[32m", yellow: "\x1b[33m" }
  : { reset: "", bold: "", dim: "", magenta: "", cyan: "", green: "", yellow: "" };

const WIDTH = 56; // inner width of the boxed card

function pad(s, n) {
  // Visible length ignores ANSI; we only ever pad plain strings here.
  if (s.length >= n) return s.slice(0, n);
  return s + " ".repeat(n - s.length);
}

function center(s, n) {
  if (s.length >= n) return s.slice(0, n);
  const total = n - s.length;
  const left = Math.floor(total / 2);
  return " ".repeat(left) + s + " ".repeat(total - left);
}

// A boxed row with colored content but a fixed visible width. We compute padding
// from the plain text, then inject color, so box borders always line up.
function row(plainLeft, plainRight, colorLeft = "", colorRight = "") {
  const gap = WIDTH - plainLeft.length - plainRight.length;
  const space = gap > 1 ? " ".repeat(gap) : " ";
  const left = colorLeft ? `${colorLeft}${plainLeft}${C.reset}` : plainLeft;
  const right = colorRight ? `${colorRight}${plainRight}${C.reset}` : plainRight;
  return `${C.dim}|${C.reset} ${left}${space}${right} ${C.dim}|${C.reset}`;
}

function rule() {
  return `${C.dim}+${"-".repeat(WIDTH + 2)}+${C.reset}`;
}

function blank() {
  return `${C.dim}|${C.reset} ${" ".repeat(WIDTH)} ${C.dim}|${C.reset}`;
}

function centeredRow(text, color = "") {
  const c = center(text, WIDTH);
  return `${C.dim}|${C.reset} ${color}${c}${color ? C.reset : ""} ${C.dim}|${C.reset}`;
}

export function renderCard(stats) {
  const head = headline(stats);
  const sup = superlative(stats);
  const lines = statLines(stats);
  const out = [];

  out.push("");
  out.push(rule());
  out.push(centeredRow("ABSOLUTELY", `${C.bold}${C.magenta}`));
  out.push(centeredRow("your AI agent, wrapped", C.dim));
  out.push(rule());
  out.push(blank());

  // Headline number.
  out.push(centeredRow(head.number, `${C.bold}${C.cyan}`));
  for (const seg of wrap(head.unit, WIDTH - 2)) out.push(centeredRow(seg, C.bold));
  for (const seg of wrap(head.caption, WIDTH - 2)) out.push(centeredRow(seg, C.dim));
  out.push(blank());
  out.push(rule());
  out.push(blank());

  // Stat body.
  for (const l of lines) {
    const left = pad(l.label, 26);
    const right = `${l.value}`;
    out.push(row(left, right, C.dim, `${C.bold}${C.green}`));
    if (l.quip) out.push(row("  " + l.quip, "", C.dim, ""));
  }

  out.push(blank());
  out.push(rule());
  out.push(blank());

  // Most-used phrase callout.
  if (stats.topPhrase) {
    out.push(centeredRow("its most-used phrase", C.dim));
    out.push(centeredRow(`"${stats.topPhrase.label}"`, `${C.bold}${C.yellow}`));
    out.push(centeredRow(`x ${stats.topPhrase.count.toLocaleString()}`, C.dim));
    out.push(blank());
  }

  // Superlative.
  out.push(centeredRow(sup.title.toUpperCase(), `${C.bold}${C.magenta}`));
  for (const seg of wrap(sup.line, WIDTH - 2)) out.push(centeredRow(seg, C.dim));
  out.push(blank());
  out.push(rule());

  const span = describeSpan(stats);
  out.push(centeredRow(span, C.dim));
  out.push(centeredRow("read-only - nothing left your machine", C.dim));
  out.push(rule());
  out.push("");

  return out.join("\n") + "\n";
}

// Wrap a sentence to a width without splitting words.
function wrap(text, width) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > width) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      cur = (cur + " " + w).trim();
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

function describeSpan(stats) {
  const { sessionCount, span } = stats;
  if (!span.firstTs || !span.lastTs) return `${sessionCount} sessions analyzed`;
  const days = Math.max(1, Math.round((span.lastTs - span.firstTs) / 86400000));
  return `${sessionCount.toLocaleString()} sessions over ${days} ${days === 1 ? "day" : "days"}`;
}

export function renderJson(stats) {
  const head = headline(stats);
  const sup = superlative(stats);
  return (
    JSON.stringify(
      {
        sessions: stats.sessionCount,
        span: stats.span,
        totals: stats.totals,
        phrases: stats.phrases,
        topPhrase: stats.topPhrase,
        favoriteTool: stats.favoriteTool,
        mostEditedFile: stats.mostEditedFile ? { file: stats.mostEditedFile.file, edits: stats.mostEditedFile.edits } : null,
        busiestHour: stats.busiestHour,
        busiestDay: stats.busiestDay,
        longestSession: stats.longestSession,
        headline: { number: head.number, unit: head.unit, caption: head.caption },
        superlative: sup,
      },
      null,
      2,
    ) + "\n"
  );
}
