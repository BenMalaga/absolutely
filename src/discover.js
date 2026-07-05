import { homedir } from "node:os";
import { join } from "node:path";
import { readdirSync, statSync, existsSync } from "node:fs";

// Read-only discovery of local agent session transcripts. We only ever list and
// read. Nothing here writes, moves, or uploads a single byte.

// Claude Code stores one JSONL transcript per session under
// ~/.claude/projects/<slugified-cwd>/<session-uuid>.jsonl
export function claudeProjectsRoot() {
  return join(homedir(), ".claude", "projects");
}

// Cursor (and a few other agents) keep chat history in SQLite, not JSONL, so a
// zero-dependency reader can't parse them cleanly. We look for any plain JSONL
// agent logs Cursor may have exported, but Claude Code is the supported source.
export function cursorLogsRoot() {
  return join(homedir(), ".cursor", "agent-logs");
}

// Recursively collect every *.jsonl under `root`. Returns absolute paths with
// their mtime and size so the caller can sort newest-first and skip empties.
function collectJsonl(root) {
  const out = [];
  if (!root || !existsSync(root)) return out;
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue; // unreadable dir: skip, never throw
    }
    for (const ent of entries) {
      const full = join(dir, ent.name);
      if (ent.isDirectory()) {
        stack.push(full);
      } else if (ent.isFile() && ent.name.endsWith(".jsonl")) {
        try {
          const st = statSync(full);
          if (st.size > 0) out.push({ path: full, mtimeMs: st.mtimeMs, size: st.size });
        } catch {
          // unreadable file: skip
        }
      }
    }
  }
  return out;
}

// Find every transcript across the supported sources. `opts.roots` overrides the
// default search (used by tests and by --dir). Newest file first.
export function findTranscripts(opts = {}) {
  const roots = opts.roots || [claudeProjectsRoot(), cursorLogsRoot()];
  const files = [];
  for (const r of roots) files.push(...collectJsonl(r));
  files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return files;
}
