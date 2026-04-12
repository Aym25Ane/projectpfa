# Agent Setup (Local Only)

This project keeps one canonical shared skill source in-repo at `.agents/skills`.

All agent-specific folders (`.cursor`, `.claude`, `.opencode`, etc.) are intentionally local-only and should not be committed.

## What Changed

- Removed committed per-agent folders from project root.
- Kept shared skills in `.agents/skills`.
- Added ignore rules so local agent folders stay untracked.

## Team Setup

Run this from repository root to create local symlinks for common tools:

```bash
scripts/setup-agent-skills.sh
```

Useful options:

```bash
# create links in another location (for testing)
scripts/setup-agent-skills.sh --target-root /tmp/agent-skill-test

# skip top-level ./skills links
scripts/setup-agent-skills.sh --no-top-level
```

## Verify Setup

```bash
ls -la .cursor/skills
ls -la .claude/skills
ls -la .opencode/skills
```

Each skill should point to `.agents/skills/<skill-name>`.

## Notes

- If a teammate uses only one tool, they can create links only for that tool.
- If your tool has its own skill installer, you can use it instead of symlinks.
- Do not commit local tool folders.

## Obsidian + LLM Wiki

Obsidian is used to browse the local knowledge layer in `llm-wiki/`.

1. Open Obsidian.
2. Choose "Open folder as vault".
3. Select this repository root.
4. Browse `llm-wiki/index.md` first.

Your installed version is expected to be `1.12.7`.
