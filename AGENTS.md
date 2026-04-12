# AGENTS.md

Operational guide for AI agents working in this repository.

## First-Read Order

Before opening large code areas, read in this order:

1. `llm-wiki/index.md`
2. `llm-wiki/project-overview.md`
3. `llm-wiki/architecture.md`
4. `CLAUDE.md`

Then open code and docs as needed.

## Source of Truth

- Code in `src/`, `prisma/`, and `scripts/` is canonical.
- `llm-wiki/` is a maintained knowledge layer that summarizes and links important context.
- If wiki and code disagree, trust code and update wiki.

## LLM Wiki Workflow

### Ingest

When major changes happen (features, schema, auth, jobs, ops):

1. Update or create relevant wiki pages.
2. Add/update links from `llm-wiki/index.md`.
3. Append one entry to `llm-wiki/log.md`.

### Query

- Answer from wiki first when possible.
- Cite file paths from code for critical behavior.
- If answer reveals a missing wiki topic, add a short note and log it.

### Lint

Periodically check wiki quality:

- stale pages after code changes,
- missing cross-links,
- pages with no inbound links,
- outdated assumptions.

## Minimal Wiki Conventions

- Markdown only.
- Keep one topic per file.
- Use concise headings and explicit links.
- Prefer relative links between wiki pages.
- Keep entries actionable for future sessions.

## Team Skill Setup

- Shared skills are stored at `.agents/skills`.
- Local tool folders are intentionally untracked.
- Setup instructions: `docs/AGENT_SETUP.md`.

## Definition of Done (Agent Tasks)

For meaningful changes (feature, schema, auth, workers, infra, major behavior):

1. Update the relevant page in `llm-wiki/`.
2. If no page fits, create a new focused wiki page and link it from `llm-wiki/index.md`.
3. Append one dated entry to `llm-wiki/log.md`.
4. Cite canonical code paths (`src/`, `prisma/`, `scripts/`) for critical behavior.
5. Keep `docs/` lean; prefer long-term agent memory in `llm-wiki/`.

For small/trivial edits, wiki updates are optional.
