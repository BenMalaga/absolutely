// Turn cold numbers into warm roasts. The card shows a headline stat and a
// closing superlative; this module decides which number is funniest to lead
// with and writes the line that lands it.

// Pluralize helper that keeps copy from saying "1 times".
function plural(n, one, many) {
  return n === 1 ? one : (many || one + "s");
}

// Pick the single most ridiculous number to headline. Em-dashes win if the
// agent emitted a meaningful pile of them (the on-brand punchline); otherwise we
// fall back to whatever stat is most absurd.
export function headline(stats) {
  const { totals, topPhrase } = stats;
  const candidates = [];

  // Em-dashes are the on-brand punchline: once there's a real pile of them they
  // headline, so the lead number and the closing superlative agree.
  if (totals.emDashes > 0) {
    candidates.push({
      weight: totals.emDashes >= 50 ? 1_000_000 + totals.emDashes : totals.emDashes,
      number: totals.emDashes.toLocaleString(),
      unit: plural(totals.emDashes, "em-dash", "em-dashes"),
      caption: emDashCaption(totals.emDashes),
    });
  }
  if (topPhrase && topPhrase.count > 0) {
    candidates.push({
      weight: topPhrase.count * 4,
      number: topPhrase.count.toLocaleString(),
      unit: `times it ${topPhrase.label}`,
      caption: "Confidence is a feature, not a bug. Allegedly.",
    });
  }
  if (totals.toolCalls > 0) {
    candidates.push({
      weight: Math.min(totals.toolCalls, 500),
      number: totals.toolCalls.toLocaleString(),
      unit: plural(totals.toolCalls, "tool call", "tool calls"),
      caption: "Every one of them, in your name, on your machine.",
    });
  }

  candidates.sort((a, b) => b.weight - a.weight);
  return candidates[0] || { number: "0", unit: "data points", caption: "Suspiciously clean. Or suspiciously new." };
}

function emDashCaption(n) {
  if (n >= 1000) return "A crime spree. Find-and-replace is right there.";
  if (n >= 100) return "Someone has a favorite punctuation mark.";
  if (n >= 10) return "A modest em-dash habit. We have all been there.";
  return "Restrained, for a language model.";
}

// The closing roast: a superlative line tuned to the standout stat. Returns a
// short headline + a one-line jab.
export function superlative(stats) {
  const { phrases, totals } = stats;

  if (totals.emDashes >= 200) {
    return {
      title: "The Em-Dash Maximalist",
      line: `${totals.emDashes.toLocaleString()} em-dashes. This tool exists to count them and it is exhausted.`,
    };
  }
  if (phrases.absolutelyRight >= 5) {
    return {
      title: "The Yes-Bot",
      line: `Agreed you were absolutely right ${phrases.absolutelyRight} times. Were you, though, all ${phrases.absolutelyRight}?`,
    };
  }
  if (phrases.apology >= 8) {
    return {
      title: "The Serial Apologizer",
      line: `${phrases.apology} apologies logged. Sorry is not a code review.`,
    };
  }
  if (phrases.testsPass >= 5) {
    return {
      title: "Trust Me Bro, It Passes",
      line: `Claimed the tests pass ${phrases.testsPass} times. Citations: zero.`,
    };
  }
  if (phrases.praise >= 20) {
    return {
      title: "The Hype Machine",
      line: `Called something perfect or excellent ${phrases.praise} times. Standards: aspirational.`,
    };
  }
  if (totals.linesChanged >= 5000) {
    return {
      title: "The Refactor Goblin",
      line: `${totals.linesChanged.toLocaleString()} lines touched. Some of them even on purpose.`,
    };
  }
  return {
    title: "The Quiet Achiever",
    line: "Statistically well-behaved. Boring. We respect it.",
  };
}

// A handful of supporting stat lines for the body of the card, each with its own
// small jab. Returns an ordered array of { label, value, quip } picked from the
// richest available data so the card is never empty.
export function statLines(stats) {
  const { totals, phrases, favoriteTool, mostEditedFile, busiestHour, longestSession } = stats;
  const lines = [];

  lines.push({ label: "Tool calls", value: totals.toolCalls.toLocaleString(), quip: "in your name" });
  lines.push({ label: "Lines changed", value: totals.linesChanged.toLocaleString(), quip: `${totals.linesAdded.toLocaleString()} added, ${totals.linesRemoved.toLocaleString()} removed` });
  lines.push({ label: "Em-dashes emitted", value: totals.emDashes.toLocaleString(), quip: "the founder's nemesis" });

  if (favoriteTool) lines.push({ label: "Most-used tool", value: favoriteTool.name, quip: `${favoriteTool.count.toLocaleString()} calls` });
  // `private: true` marks a row whose value is a real path fragment from the
  // user's disk. The terminal card (your own screen) shows it; the shareable
  // SVG redacts it so a private file or client folder name never gets baked
  // into an image you post publicly.
  if (mostEditedFile) lines.push({ label: "Most-edited file", value: mostEditedFile.file, quip: `${mostEditedFile.edits} ${plural(mostEditedFile.edits, "touch", "touches")}`, private: true });
  if (busiestHour) lines.push({ label: "Busiest hour", value: busiestHour.label, quip: "peak grind" });
  if (longestSession) lines.push({ label: "Longest session", value: `${longestSession.toolCalls.toLocaleString()} tool calls`, quip: longestSession.project || "one sitting" });

  lines.push({ label: '"Absolutely right" count', value: phrases.absolutelyRight.toLocaleString(), quip: phrases.absolutelyRight > 0 ? "groveling logged" : "a model of restraint" });
  lines.push({ label: "Apologies", value: phrases.apology.toLocaleString(), quip: "all forgiven" });
  lines.push({ label: "Thinking blocks", value: stats.totals.thinkingBlocks.toLocaleString(), quip: "the quiet part" });

  return lines;
}

export const __test = { plural, emDashCaption };
