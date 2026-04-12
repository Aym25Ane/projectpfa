# Docs Status

## Current state

- `docs/` has been reduced to active operational docs.
- Legacy markdown and subfolders were moved to `docs/archive/legacy-2026-04/`.
- `llm-wiki/` is now the preferred living knowledge layer for AI agent sessions.

## Rationale

- Reduce stale or conflicting documentation at repo root level.
- Keep historical context without deleting potentially useful records.
- Make onboarding and future sessions faster and more reliable.

## Maintenance rule

When a legacy document is validated and still useful:

1. move it back to `docs/` (or rewrite it),
2. mark it as active in `docs/docs-guide.md`,
3. add an entry in `llm-wiki/log.md`.
