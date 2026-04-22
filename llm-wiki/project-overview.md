# Project Overview

## What This Project Is

Maroc Affiliate is a Next.js 15 platform for multi-role commerce operations.

It supports:

- Admin workflows (catalog, delivery, operations, automation).
- Seller workflows (ordering and team-based access).
- Warehouse workflows (stock, fulfillment, POS).

## Core Stack

- Next.js 15 (App Router) + TypeScript.
- Prisma + PostgreSQL.
- NextAuth v5 for auth.
- Tailwind + Radix + shadcn/ui for UI.
- BullMQ workers for async jobs (for example WhatsApp reminders).

## Key Directories

- `src/` - application routes, components, server actions, and domain logic.
- `prisma/` - schema and migrations.
- `scripts/` - operational scripts.
- `docs/` - implementation docs and analysis notes.

## Multi-Role Surface

- `admin`: full management features.
- `seller`: scoped seller operations.
- `warehouse`: local stock and POS responsibilities.

## Canonical Rule

If this page conflicts with implementation, code is the source of truth.

## Quick Navigation

- [Architecture](./architecture.md)
- [Workflows](./workflows.md)
- [Warehouse Fulfillment System](./warehouse-fulfillment-system.md)
- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Testing Strategy](./testing-strategy.md)
- [City-Owned Routing Schema Plan](./city-owned-routing-schema-plan.md)
