#!/usr/bin/env python3
"""Claude Code PreToolUse hook: refuse to change a raw file that already exists.

Raw files (sources/captures/, media/files/) are kept as found. A new one may be written;
an existing one may not be edited or overwritten. Corrections belong on the reading page
in sources/ or media/. tools/check.py catches by hash anything that slips past this.
"""
import json, os, sys

RAW = ("/sources/captures/", "/media/files/")

def main():
    try:
        path = json.load(sys.stdin).get("tool_input", {}).get("file_path", "")
    except ValueError:
        return
    full = os.path.realpath(os.path.abspath(path)) if path else ""
    if full and any(seg in full for seg in RAW) and os.path.exists(full):
        print(json.dumps({"hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": f"{path} is a raw file and is never edited (AGENTS.md, the four layers). "
                                        "Put the correction on its reading page in sources/ or media/.",
        }}))

main()
