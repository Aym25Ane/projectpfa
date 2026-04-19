# Testing Strategy

## Related Notes

- [Project Overview](./project-overview.md)
- [Architecture](./architecture.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)
- [Main Warehouse Runbook](./main-warehouse-runbook.md)

## Purpose

Define the project's quality gates and test architecture so future feature work ships with repeatable verification.

## Quality Gates

Run from repository root:

1. Lint:

```bash
pnpm lint
```

2. Typecheck:

```bash
pnpm typecheck
```

3. Tests:

```bash
pnpm test
```

For split execution:

```bash
pnpm test:unit
pnpm test:integration
pnpm test:coverage
```

## Test Stack

- Runner: `vitest`
- Coverage: `@vitest/coverage-v8`
- Config: `vitest.config.ts`
- Shared test setup: `tests/setup.ts`

Path alias `@/*` is available in tests via Vitest config alias resolution.

## Test Layout

- Unit tests: `tests/unit/**/*.test.ts`
- Integration tests: `tests/integration/**/*.test.ts`

Unit tests should prefer pure logic and avoid database/network side effects.

Integration tests may exercise module boundaries with mocked transactional clients or controlled environment scaffolding.

## Current Coverage Focus (Wave A)

- Main stock parity comparison logic:
  - `tests/unit/main-stock-parity.test.ts`
  - source: `src/lib/main-stock-parity.ts`
- Warehouse-only stock aggregation behavior:
  - `tests/unit/product-stock-summary.test.ts`
- Seller visibility logic:
  - `tests/unit/seller-visibility.test.ts`
- Order risk status decisions:
  - `tests/unit/order-risk-status.test.ts`
- POS cart-hold quantity/availability helpers:
  - `tests/unit/pos-cart-hold.test.ts`
- Seller withdrawal net-amount arithmetic:
  - `tests/unit/liability-withdrawal-net.test.ts`
- Returned-status risk policy filtering behavior:
  - `tests/integration/order-risk-returned-statuses.test.ts`

## Type Safety Stabilization

To keep `pnpm typecheck` green:

- Main stock parity comparison logic was extracted to typed reusable module:
  - `src/lib/main-stock-parity.ts`
- Cutover scripts now consume typed rows:
  - `scripts/migrate-main-stock-to-main-warehouse.ts`
  - `scripts/verify-main-stock-parity.ts`

## Notes and Constraints

- `pnpm lint` currently passes with warnings in unrelated existing UI files; no lint errors block CI-equivalent checks.
- Test setup injects fallback `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for modules importing Prisma at module scope.

## Recommended Policy for Upcoming Wave B

- Add tests in the same PR as behavior changes.
- Require `pnpm typecheck` and `pnpm test` to pass before merge.
- Treat lint warnings as follow-up debt unless a touched file introduces new warnings.
