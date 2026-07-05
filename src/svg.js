import { headline, superlative, statLines } from "./roast.js";

// Render the same Wrapped stats as a shareable SVG card. Zero dependencies: it's
// a hand-built string. SVG is post-able as-is and converts to PNG with any
// renderer (rsvg-convert, Inkscape, a browser) if a raster is wanted.

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderSvg(stats) {
  const head = headline(stats);
  const sup = superlative(stats);
  const lines = statLines(stats).slice(0, 6);

  const W = 800;
  const H = 1000;
  const bg = "#0E0B16";
  const accent = "#B98BFF";
  const cyan = "#5BE0D4";
  const green = "#7CF29C";
  const dim = "#7A7490";
  const text = "#F2EEFA";

  // The SVG is built to be posted publicly, so we never bake a real path
  // fragment from the user's disk into it. Rows flagged `private` (e.g. the
  // most-edited file) show a redacted placeholder here; the full value still
  // appears on the user's own terminal card.
  const rows = lines
    .map((l, i) => {
      const y = 470 + i * 64;
      const value = l.private ? "(private)" : l.value;
      return `
    <text x="64" y="${y}" font-family="ui-monospace, monospace" font-size="22" fill="${dim}">${esc(l.label)}</text>
    <text x="${W - 64}" y="${y}" text-anchor="end" font-family="ui-monospace, monospace" font-size="24" font-weight="700" fill="${green}">${esc(value)}</text>`;
    })
    .join("");

  const phraseBlock = stats.topPhrase
    ? `
    <text x="${W / 2}" y="888" text-anchor="middle" font-family="ui-monospace, monospace" font-size="18" fill="${dim}">most-used phrase</text>
    <text x="${W / 2}" y="918" text-anchor="middle" font-family="ui-monospace, monospace" font-size="24" font-weight="700" fill="${cyan}">"${esc(stats.topPhrase.label)}" x${stats.topPhrase.count}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" rx="28" fill="${bg}"/>
  <rect x="20" y="20" width="${W - 40}" height="${H - 40}" rx="20" fill="none" stroke="${accent}" stroke-opacity="0.25" stroke-width="2"/>

  <text x="${W / 2}" y="96" text-anchor="middle" font-family="ui-monospace, monospace" font-size="44" font-weight="800" letter-spacing="6" fill="${accent}">ABSOLUTELY</text>
  <text x="${W / 2}" y="132" text-anchor="middle" font-family="ui-monospace, monospace" font-size="20" fill="${dim}">your AI agent, wrapped</text>

  <text x="${W / 2}" y="270" text-anchor="middle" font-family="ui-monospace, monospace" font-size="120" font-weight="800" fill="${cyan}">${esc(head.number)}</text>
  <text x="${W / 2}" y="318" text-anchor="middle" font-family="ui-monospace, monospace" font-size="28" font-weight="700" fill="${text}">${esc(head.unit)}</text>
  <text x="${W / 2}" y="356" text-anchor="middle" font-family="ui-monospace, monospace" font-size="18" fill="${dim}">${esc(head.caption)}</text>

  <line x1="64" y1="410" x2="${W - 64}" y2="410" stroke="${accent}" stroke-opacity="0.2" stroke-width="1.5"/>
  ${rows}
  <line x1="64" y1="838" x2="${W - 64}" y2="838" stroke="${accent}" stroke-opacity="0.2" stroke-width="1.5"/>
  ${phraseBlock}

  <text x="${W / 2}" y="958" text-anchor="middle" font-family="ui-monospace, monospace" font-size="26" font-weight="800" fill="${accent}">${esc(sup.title.toUpperCase())}</text>
  <text x="${W / 2}" y="982" text-anchor="middle" font-family="ui-monospace, monospace" font-size="15" fill="${dim}">read-only - nothing left your machine</text>
</svg>
`;
}

export const __test = { esc };
