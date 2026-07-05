# Contributing to absolutely

Thanks for helping. `absolutely` is small, zero-dependency, and **read-only and
offline by design**. It must never gain a code path that writes to a transcript,
makes a network call, or sends data anywhere. Keep it that way: the privacy
promise is the product.

## Development

```bash
git clone https://github.com/BenMalaga/absolutely
cd absolutely
node --test                          # unit tests, pure parsing + counting, no I/O
node bin/absolutely.js --help
node bin/absolutely.js               # wrap your own local transcripts
node bin/absolutely.js --limit 20    # faster, on your 20 most recent sessions
```

No build step, no dependencies. ES modules, Node 18 or newer. Everything reads
from `~/.claude/projects` (or a `--dir` you pass) and prints to stdout.

### Layout

| File | Responsibility |
| --- | --- |
| `src/lexicon.js` | The behavioral lexicon: the regexes and counters. **This is where new tics go**, and where the comedy lives. |
| `src/parse.js` | Parse one JSONL transcript into a normalized, read-only event stream. Tolerant of malformed lines. |
| `src/discover.js` | Find transcript files on disk. The only module that touches the filesystem to list. |
| `src/stats.js` | **Pure functions** that aggregate events into the Wrapped numbers. Unit-tested with synthetic events. |
| `src/roast.js` | Headline picker, superlatives, and the per-stat jabs. Editorial only. |
| `src/card.js` | Terminal + JSON rendering. ANSI gated on `isTTY`. |
| `src/svg.js` | The shareable SVG card. A hand-built string, zero dependencies. |
| `src/cli.js` | Argument parsing and orchestration. |

The rule that keeps the project honest: **every number on the card must be a
real count from the transcripts.** The jokes are editorial; the stats are not. If
you add a counter, add a unit test in `test/stats.test.js` with synthetic events
that prove it counts what it claims.

## Adding a tic to the lexicon

1. Open `src/lexicon.js`.
2. Add a case-insensitive `RegExp` for the phrase. Keep it tight: a pattern that
   over-matches stops being funny and starts being a lie.
3. Add an entry to the `PATTERNS` array with a stable `key` and a human `label`
   (the label is what the card prints).
4. Optionally give it a superlative in `src/roast.js`.
5. Add a test asserting it fires on the tic and not on innocent text.

## Most-wanted contributions

1. **More agents.** Cursor, Windsurf, Cline, and Aider keep history in SQLite or
   other formats. A reader for one of them (kept zero-dependency, or behind an
   optional import) is the highest-value addition.
2. **More tics.** The lexicon is a starting set. Real, recognizable agent
   behaviors that can be counted honestly are very welcome.
3. **Better superlatives.** The roast lines are the payoff. Sharper ones land.
4. **A PNG writer** that stays dependency-free (or degrades gracefully when a
   renderer is present).

Open an issue to claim one. MIT licensed; contributions ship under the same
license.

## Code of conduct

Be kind. `absolutely` roasts the agent, not people. Contributors should too.
