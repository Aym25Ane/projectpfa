# Docs Directory Guide

This folder is now intentionally minimal.

## Active docs

- `AGENT_SETUP.md` - Team setup for local agent tooling and shared skills.
- `warehouse-routing-priority-admin.md` - Warehouse-first routing policy workflow, city mapping semantics, and precedence rules.
- `rbac-permissions-first.md` - Authorization rule: enforce access with permissions, not role names.
- `safe-destructive-operations.md` - Archive-first deletion safety pattern with dependency preflight checks.

## Archived docs

- Legacy docs were moved to `docs/archive/legacy-2026-04/`.
- They are kept for historical context and rollback safety.
- Treat archived docs as non-authoritative until reviewed.

## Source of truth

- Code is the source of truth (`src/`, `prisma/`, `scripts/`).
- Ongoing AI-readable project memory lives in `llm-wiki/`.

## Going forward

- Add new long-form implementation notes only if they are actively maintained.
- Prefer adding operational and architecture updates to `llm-wiki/`.
