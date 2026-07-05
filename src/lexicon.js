// The behavioral lexicon. This is where the comedy lives.
//
// Each entry matches a recognizable tic of an AI coding agent in its
// assistant-authored prose (NOT tool output, NOT your prompts). Every regex is
// case-insensitive and counts one hit per match across a message's text blocks.
//
// Keep these honest: they should fire on things the agent actually said. If a
// pattern is too loose it stops being funny and starts being a lie.

// Helper: a global, case-insensitive matcher whose count is the number of hits.
function rx(source) {
  return new RegExp(source, "gi");
}

// The marquee groveling phrase. The reason this tool is named what it is.
export const ABSOLUTELY_RIGHT = rx("\\byou(?:'re| are| r)\\s+absolutely\\s+right\\b");

// The wider agreement reflex: "you're right", "you're correct", "good point".
export const AGREEMENT = rx("\\b(?:you(?:'re| are| r)\\s+(?:absolutely |completely |totally |so )?(?:right|correct)|good (?:point|catch|call)|fair (?:point|enough))\\b");

// Apologies and groveling. The agent is very sorry.
export const APOLOGY = rx("\\b(?:i (?:apolog(?:ize|ise))|apologies|i'?m (?:so )?sorry|my (?:apologies|mistake|bad|apology)|sorry (?:about|for) that)\\b");

// Effusive praise of you, the request, or itself. The hype reflex.
export const PRAISE = rx("\\b(?:perfect|excellent|great (?:catch|question|point|idea)|brilliant|fantastic|wonderful|amazing)\\b");

// Overconfidence and false-finality markers. Famous last words.
export const OVERCONFIDENCE = rx("\\b(?:this should (?:now )?(?:work|fix|do it)|that (?:should )?(?:do it|fixes it)|now it works|should be (?:all )?(?:set|good|fixed)|this will (?:definitely|certainly) work|easy(?:\\s|[!.])|simple(?:\\s|[!.])|just (?:a|one) (?:quick|small|simple))\\b");

// Claims that tests pass. Stated with feeling, audited by no one.
export const TESTS_PASS = rx("\\b(?:(?:all )?tests? (?:are )?(?:now )?pass(?:ing|ed|es)?|tests? (?:are )?green|everything passes|all green|passing now|(?:the )?(?:test )?suite passes)\\b");

// Hedging and weasel words. The agent covers itself.
export const HEDGING = rx("\\b(?:i (?:believe|think|suspect)|it (?:appears|seems)|presumably|likely|probably|might (?:be|need)|should (?:probably|likely))\\b");

// Filler openers that announce work about to begin. The throat-clear.
export const THROAT_CLEAR = rx("\\b(?:let me (?:just )?|let's |i'?ll (?:go ahead and )?|now (?:i'?ll|let me|let's)|first,? (?:let me|i'?ll))\\b");

// "Absolutely" on its own, the affirmation the whole tool is named for.
export const ABSOLUTELY = rx("\\babsolutely\\b");

// The em-dash. The agent's favorite punctuation and this tool's punchline.
// Counted as a literal character elsewhere (em-dashes can't live in a JS regex
// in this codebase: the project forbids the character in source). See stats.js.
export const EM_DASH_CODEPOINT = 0x2014;

// Ordered registry the counters iterate. Keep keys stable: the card and the
// JSON output key off them.
export const PATTERNS = [
  { key: "absolutelyRight", label: "you're absolutely right", re: ABSOLUTELY_RIGHT },
  { key: "agreement", label: "agreed with you", re: AGREEMENT },
  { key: "apology", label: "apologized", re: APOLOGY },
  { key: "praise", label: "called something perfect / excellent", re: PRAISE },
  { key: "overconfidence", label: "promised it would just work", re: OVERCONFIDENCE },
  { key: "testsPass", label: "claimed the tests pass", re: TESTS_PASS },
  { key: "hedging", label: "hedged (i believe / it seems)", re: HEDGING },
  { key: "throatClear", label: "said let me / i'll just before working", re: THROAT_CLEAR },
  { key: "absolutely", label: 'said the word "absolutely"', re: ABSOLUTELY },
];

// Count every (global) match of `re` inside `text`. Resets lastIndex so the
// shared regex objects stay reusable across calls.
export function countMatches(text, re) {
  if (!text) return 0;
  re.lastIndex = 0;
  let n = 0;
  while (re.exec(text) !== null) n++;
  return n;
}

// Count a single literal codepoint (used for em-dashes, which the source of
// this file is not allowed to contain as a literal).
export function countCodepoint(text, codepoint) {
  if (!text) return 0;
  const ch = String.fromCodePoint(codepoint);
  let n = 0;
  let i = text.indexOf(ch);
  while (i !== -1) {
    n++;
    i = text.indexOf(ch, i + 1);
  }
  return n;
}
