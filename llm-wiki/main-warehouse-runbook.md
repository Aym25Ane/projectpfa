# Main Warehouse Runbook

## Related Notes

- [Main Warehouse Strategy](./main-warehouse-strategy.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)
- [Testing Strategy](./testing-strategy.md)

## Purpose

Operational runbook for Wave A cutover commands and verification steps.

This page is written to make production rollout straightforward by replaying the same tested sequence used in test DB.

## Preconditions

- Branch contains schema + scripts introduced for main warehouse cutover.
- Database backup/snapshot is available before migration steps.
- `DATABASE_URL` points to the intended environment.

## Commands (Test DB Sequence)

Run from repo root.

1. Validate schema:

```bash
pnpm exec prisma validate
```

2. Apply schema migration:

```bash
pnpm exec prisma migrate deploy
```

Note: use `migrate deploy` for shared/test/prod environments to avoid shadow DB dependency.

3. Ensure system Main Warehouse exists and is protected:

```bash
pnpm exec tsx scripts/bootstrap-main-warehouse.ts
pnpm exec tsx scripts/assert-main-warehouse-invariant.ts
```

4. Migrate central stock from `MainStock` to `WarehouseStock(mainWarehouseId)`:

```bash
pnpm exec tsx scripts/migrate-main-stock-to-main-warehouse.ts
```

If migration volume is high, increase command timeout in CI/runner.

5. Verify parity after migration:

```bash
pnpm exec tsx scripts/verify-main-stock-parity.ts
```

6. Verify code guardrail for `mainStock` references:

```bash
pnpm exec tsx scripts/check-main-stock-usage.ts
```

## Expected Outputs

- `assert-main-warehouse-invariant` exits successfully and prints exactly one MAIN system warehouse.
- `migrate-main-stock-to-main-warehouse` reports created/updated row counts.
- `verify-main-stock-parity` reports no mismatches.
- `check-main-stock-usage` reports only allowlisted references.

## Test DB Execution Notes (2026-04-12)

- `pnpm exec prisma migrate dev` failed due to historical shadow DB migration conflict (`P3006` on older migration).
- `pnpm exec prisma migrate deploy` succeeded and applied `20260412180000_add_system_main_warehouse`.
- `scripts/bootstrap-main-warehouse.ts` created system main warehouse with ID `9`.
- `scripts/assert-main-warehouse-invariant.ts` passed after bootstrap.
- `scripts/migrate-main-stock-to-main-warehouse.ts` processed `2043` rows.
- `scripts/verify-main-stock-parity.ts` passed:
  - MainStock rows: `2043`, quantity: `726289`, reserved: `0`
  - MainWarehouse stock rows: `2043`, quantity: `726289`, reserved: `0`

## Test DB Execution Notes (Wave A write-path slice)

- Re-ran foundational sequence after write-path code changes:
  - `pnpm exec tsx scripts/bootstrap-main-warehouse.ts`
  - `pnpm exec tsx scripts/assert-main-warehouse-invariant.ts`
  - `pnpm exec tsx scripts/migrate-main-stock-to-main-warehouse.ts`
  - `pnpm exec tsx scripts/verify-main-stock-parity.ts`
- Result: invariant and parity remained green (same totals, no mismatches).
- Guardrail check remained green:
  - `pnpm exec tsx scripts/check-main-stock-usage.ts`.

## Test DB Execution Notes (Wave A read-path slice)

- Completed main warehouse read-path cutover for:
  - admin main stock dashboard queries/types/components,
  - product stock summary/detail/edit stock relation checks,
  - WhatsApp reminder and messaging stock readers.
- Re-ran validation + operational sequence:
  - `pnpm exec prisma validate`
  - `pnpm exec tsx scripts/check-main-stock-usage.ts`
  - `pnpm exec tsx scripts/bootstrap-main-warehouse.ts`
  - `pnpm exec tsx scripts/assert-main-warehouse-invariant.ts`
  - `pnpm exec tsx scripts/migrate-main-stock-to-main-warehouse.ts`
  - `pnpm exec tsx scripts/verify-main-stock-parity.ts`
- Results:
  - Prisma schema validation passed.
  - main-stock usage guardrail reported no `mainStock` relation/runtime usage in scanned source paths.
  - Main warehouse bootstrap updated existing system warehouse `id=9` (no duplicate created).
  - Main warehouse invariant passed (exactly one system MAIN warehouse).
  - Migration replay updated `2043` rows (`created=0`, `updated=2043`).
  - Parity remained green (`2043` rows, quantity `726289`, reserved `0` on both sources).

## Test DB Execution Notes (Quality Gate Foundation)

- Added formal test tooling and scripts:
  - `vitest.config.ts`
  - `tests/setup.ts`
  - `pnpm` scripts: `typecheck`, `test`, `test:unit`, `test:integration`, `test:watch`, `test:coverage`.
- Stabilized script type safety for strict TypeScript checks by extracting typed parity logic:
  - `src/lib/main-stock-parity.ts`
  - updated `scripts/migrate-main-stock-to-main-warehouse.ts`
  - updated `scripts/verify-main-stock-parity.ts`.
- Baseline verification executed:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (7 files, 19 tests)
  - `pnpm lint` ✅ with existing non-blocking warnings in unrelated files.

## Files Introduced for Cutover Operations

- `src/lib/main-warehouse.ts`
- `scripts/bootstrap-main-warehouse.ts`
- `scripts/assert-main-warehouse-invariant.ts`
- `scripts/migrate-main-stock-to-main-warehouse.ts`
- `scripts/verify-main-stock-parity.ts`
- `scripts/check-main-stock-usage.ts`
- `prisma/migrations/20260412180000_add_system_main_warehouse/migration.sql`

## Test DB Execution Notes (Wave B phase-1 city-domain foundation)

- Applied canonical city migration and backfill:
  - `pnpm exec prisma migrate deploy`
  - migration: `20260412213000_add_canonical_city_domain`
- First deploy attempt failed on SQL conflict dedup (`21000`), fixed migration SQL grouping and redeployed.
- Resolved failed migration state before redeploy:
  - `pnpm exec prisma migrate resolve --rolled-back 20260412213000_add_canonical_city_domain`
  - then `pnpm exec prisma migrate deploy` (success).
- Seeded/updated canonical city mappings from Ozone API dataset:
  - `set -a && source .env && set +a && node scripts/import-ozone-cities.js`
- Ozone import summary:
  - fetched `674` API cities,
  - updated existing delivery fee mappings heavily,
  - created `51` new delivery fee rows,
  - total delivery fees after import: `1046`.
- Verification after phase-1 implementation:
  - `pnpm exec prisma validate` ✅
  - `pnpm exec prisma generate` ✅
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (7 files, 19 tests)
  - `pnpm lint` ✅ with existing non-blocking baseline warnings.

## Test DB Execution Notes (Wave B phase-2 routing stabilization slice)

- Stabilized in-progress Wave B routing refactor around create-order + city selector contracts.
- Key code fixes applied:
  - narrowed resolved item typing in create-order to guarantee `warehouseStockId` before persistence,
  - aligned city selector callback shape consumers to `{ city, cityId }`,
  - refined route ranking to honor preferred warehouse in exact-tie scenarios,
  - removed dead city-selector variables and stabilized customer form route preview state handling,
  - added route re-preview wiring from current cart items so displayed fee/warehouse updates while cart changes.
- Validation commands executed after fixes:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (9 files, 24 tests)
  - `pnpm lint` ✅ (warnings only, no blocking errors).

## Test DB Execution Notes (Wave B phase-S1 city-owned policy foundation)

- Added additive schema/migration for city-owned pricing + warehouse-city policy ownership:
  - `prisma/migrations/20260413231500_add_city_owned_routing_policy/migration.sql`
  - `prisma/schema.prisma` model updates.
- Added policy resolver scaffolding and integrated route service precedence:
  - `src/lib/city-routing-policy/resolve-city-pricing.ts`
  - `src/lib/city-routing-policy/get-city-warehouse-policy.ts`
  - `src/lib/fulfillment-routing/route-order.ts`
- Current resolver precedence:
  - city warehouse override -> city pricing policy -> legacy delivery fee fallback.
- Validation commands executed:
  - `pnpm exec prisma validate` ✅
  - `pnpm exec prisma generate` ✅
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (9 files, 26 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## Production Adaptation Notes

- Keep same command order as test DB.
- Run during a quiet window to minimize write contention around migration.
- Capture command outputs in deployment notes (counts, mismatches, invariant check table).
- If parity check fails, stop rollout and fix before enabling Wave A runtime cutover code.

## Rollback Guidance

- Preferred path remains forward-fix.
- If required, restore DB snapshot and rerun cutover after fixing migration/script logic.
