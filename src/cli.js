import { argv, exit, stdout, stderr } from "node:process";
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { findTranscripts, claudeProjectsRoot } from "./discover.js";
import { parseTranscript } from "./parse.js";
import { computeStats } from "./stats.js";
import { renderCard, renderJson } from "./card.js";
import { renderSvg } from "./svg.js";

const VERSION = createRequire(import.meta.url)("../package.json").version;

function fail(msg) {
  stderr.write(`absolutely: ${msg}\n`);
  exit(2);
}

function parseArgs(args) {
  const opts = { dir: null, limit: null, format: "card", svgPath: null };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const take = () => {
      const v = args[++i];
      if (v == null) fail(`${a} needs a value`);
      return v;
    };
    if (a === "--dir") opts.dir = take();
    else if (a === "--limit" || a === "-n") opts.limit = Number(take());
    else if (a === "--json") opts.format = "json";
    else if (a === "--svg") opts.svgPath = take();
    else if (a === "-h" || a === "--help") opts.help = true;
    else if (a === "-v" || a === "--version") opts.version = true;
    else fail(`unknown option: ${a}`);
  }
  if (opts.limit != null && (!Number.isFinite(opts.limit) || opts.limit <= 0)) fail("--limit must be a positive number");
  return opts;
}

function printHelp() {
  stdout.write(`absolutely ${VERSION} - Spotify Wrapped for your AI coding agent.

Reads your local coding-agent session transcripts (Claude Code JSONL under
~/.claude/projects), counts the funny stuff, and prints a shareable Wrapped
card. Read-only and offline: it never writes to a transcript and never uploads
a single byte.

Usage:
  absolutely [options]

Options:
      --dir <path>     Analyze transcripts under a specific directory instead of
                       the default ~/.claude/projects.
  -n, --limit <n>      Only the n most recent sessions (newest first).
      --json           Machine-readable JSON instead of the card.
      --svg <file>     Also write a shareable SVG card to <file>.
  -h, --help           Show this help.
  -v, --version        Show version.

Examples:
  npx @benmalaga/absolutely            # this year (well, all of it) in a card
  absolutely --limit 50                # just your 50 most recent sessions
  absolutely --svg wrapped.svg         # write a card to post
  absolutely --json | jq .totals       # the raw numbers

Privacy: everything runs locally. No account, no network, no telemetry. The
transcripts are read, never modified.
`);
}

export async function main() {
  const opts = parseArgs(argv.slice(2));
  if (opts.version) return void stdout.write(`absolutely ${VERSION}\n`);
  if (opts.help) return void printHelp();

  const roots = opts.dir ? [opts.dir] : undefined;
  const files = findTranscripts({ roots });

  if (files.length === 0) {
    const where = opts.dir || claudeProjectsRoot();
    stderr.write(
      `absolutely: no agent transcripts found under ${where}.\n` +
        `If you use Claude Code, run a session or two first, then come back.\n` +
        `You can also point it elsewhere with --dir <path>.\n`,
    );
    exit(1);
  }

  const chosen = opts.limit ? files.slice(0, opts.limit) : files;

  const tick = (done, total) => {
    if (stdout.isTTY && opts.format === "card") stdout.write(`\r\x1b[2KReading ${done}/${total} sessions...`);
  };

  const transcripts = [];
  for (let i = 0; i < chosen.length; i++) {
    transcripts.push(parseTranscript(chosen[i].path));
    if (i % 25 === 0 || i === chosen.length - 1) tick(i + 1, chosen.length);
  }
  if (stdout.isTTY && opts.format === "card") stdout.write("\r\x1b[2K");

  const stats = computeStats(transcripts);

  if (stats.totals.assistantMessages === 0 && stats.totals.toolCalls === 0) {
    fail(`found ${files.length} files but none contained agent activity. Nothing to wrap yet.`);
  }

  if (opts.svgPath) {
    try {
      writeFileSync(opts.svgPath, renderSvg(stats), "utf8");
      stderr.write(`absolutely: wrote ${opts.svgPath}\n`);
    } catch (e) {
      fail(`could not write ${opts.svgPath}: ${e?.message || e}`);
    }
  }

  if (opts.format === "json") stdout.write(renderJson(stats));
  else stdout.write(renderCard(stats));
}
