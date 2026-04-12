# LLM Wiki Log

## [2026-04-12] ingest | Initialize LLM wiki and agent setup cleanup

- Added `AGENTS.md` with first-read order and wiki workflow.
- Added `llm-wiki/` seed pages (`index`, `project-overview`, `architecture`, `workflows`, `log`).
- Added `docs/AGENT_SETUP.md` for local agent folder reinstallation.
- Removed committed per-agent local folders while keeping shared skills in `.agents/skills`.

## [2026-04-12] ingest | Archive stale docs and make wiki primary

- Moved legacy files from `docs/` to `docs/archive/legacy-2026-04/`.
- Added `docs/docs-guide.md` to define active vs archived docs policy.
- Added `llm-wiki/docs-status.md` and linked it from `llm-wiki/index.md`.

## [2026-04-12] ingest | Rename repeated README files for clearer graph

- Renamed non-root `README.md` files to unique, descriptive names.
- Preserved root `README.md` as project entrypoint.
- Reduced Obsidian graph collisions caused by identical note titles.

## [2026-04-12] ingest | Add explicit agent definition-of-done checklist

- Extended `AGENTS.md` with a definition-of-done checklist for meaningful tasks.
- Clarified when wiki updates are required vs optional for trivial edits.
