#!/usr/bin/env python3
"""Generate a synthetic Claude Code transcript fixture for the absolutely demo.

Produces generic, obviously-fake sessions (project names like "my-saas") so the
recorded demo GIF never shows any real or private project data. Run this, then
point absolutely at the output:

    python3 demo/generate_fixture.py
    node bin/absolutely.js --dir demo-sessions

The generated demo-sessions/ folder is gitignored; only this generator, the vhs
tape, and the rendered GIF are committed. Em-dashes are injected with the
\\u2014 escape (never a literal em-dash in source) so the tool has something to
count for its headline gag while keeping this file rule-clean.
"""
import json
import os
import random

EMDASH = "\u2014"  # the char it counts, via escape so no literal em-dash in source
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "demo-sessions")

# Deterministic so the demo card is stable across re-records.
rng = random.Random(20260705)

PROJECTS = [
    ("/Users/dev/my-saas", "src/server.js"),
    ("/Users/dev/cli-tools", "lib/parse.js"),
    ("/Users/dev/weekend-hack", "app/page.tsx"),
]
TOOLS = ["Bash"] * 6 + ["Edit"] * 4 + ["Read"] * 3 + ["Write"] * 1 + ["Grep"] * 2
GROVEL = ["You're absolutely right, that was my mistake.",
          "Absolutely right - let me fix that."]
SORRY = ["Sorry about that, I misread the config.",
         "Apologies, I should have checked first."]
# Assistant chatter with em-dashes injected (the thing the tool counts).
CHATTER = [
    f"Done {EMDASH} the endpoint returns 200 now.",
    f"Two options here {EMDASH} cache it, or recompute per request.",
    f"That refactor is clean {EMDASH} no behavior change, just clarity.",
    "Ran the tests. All green.",
    f"Nudged the config {EMDASH} it should build now.",
]

def blk_text(t): return {"type": "text", "text": t}
def blk_think(): return {"type": "thinking"}
def blk_tool(name, cwd, file):
    if name == "Edit":
        return {"type": "tool_use", "name": "Edit", "input": {
            "file_path": file,
            "old_string": "\n".join(f"old line {i}" for i in range(rng.randint(2, 9))),
            "new_string": "\n".join(f"new line {i}" for i in range(rng.randint(3, 14)))}}
    if name == "Write":
        return {"type": "tool_use", "name": "Write", "input": {
            "file_path": file,
            "content": "\n".join(f"line {i}" for i in range(rng.randint(20, 80)))}}
    if name == "Bash":
        return {"type": "tool_use", "name": "Bash", "input": {"command": "npm test"}}
    if name == "Grep":
        return {"type": "tool_use", "name": "Grep", "input": {"pattern": "TODO"}}
    return {"type": "tool_use", "name": "Read", "input": {"file_path": file}}

def main():
    os.makedirs(OUT, exist_ok=True)
    total_tools = 0
    for pi, (cwd, mainfile) in enumerate(PROJECTS):
        sessions = rng.randint(6, 10)
        for s in range(sessions):
            recs = []
            # busiest hour clusters at 14:00 (2pm)
            hour = 14 if rng.random() < 0.55 else rng.randint(9, 22)
            day = 3 + (pi * 4 + s) % 25
            n_turns = rng.randint(20, 60)
            for turn in range(n_turns):
                minute = (turn * 7) % 60
                ts = f"2026-06-{day:02d}T{hour:02d}:{minute:02d}:00.000Z"
                # occasional human prompt
                if turn % 9 == 0:
                    recs.append({"type": "user", "timestamp": ts, "cwd": cwd,
                                 "message": {"role": "user", "content": "keep going"}})
                content = [blk_think()]
                # 1-3 tool calls per assistant turn
                for _ in range(rng.randint(1, 3)):
                    name = rng.choice(TOOLS)
                    content.append(blk_tool(name, cwd, mainfile if name in ("Edit", "Read") else f"{cwd}/misc.js"))
                    total_tools += 1
                # some chatter, rare grovel/apology
                text = rng.choice(CHATTER)
                if rng.random() < 0.03:
                    text = rng.choice(GROVEL)
                elif rng.random() < 0.025:
                    text = rng.choice(SORRY)
                content.append(blk_text(text))
                recs.append({"type": "assistant", "sessionId": f"{pi}-{s}",
                             "timestamp": ts, "cwd": cwd,
                             "message": {"role": "assistant", "model": "claude-opus-4-8", "content": content}})
            proj_dir = os.path.join(OUT, cwd.strip("/").replace("/", "-"))
            os.makedirs(proj_dir, exist_ok=True)
            with open(os.path.join(proj_dir, f"session-{s}.jsonl"), "w") as f:
                for r in recs:
                    f.write(json.dumps(r) + "\n")
    print(f"wrote fixture to {OUT} ({total_tools} tool calls across {len(PROJECTS)} projects)")

if __name__ == "__main__":
    main()
