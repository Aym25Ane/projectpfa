# Split Order Suggestion Plan

## Related Notes

- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [City Warehouse Priority Routing Plan](./city-warehouse-priority-routing-plan.md)
- [Wave B City + Routing Blueprint](./wave-b-city-routing-blueprint.md)
- [Testing Strategy](./testing-strategy.md)

## Goal

When a single warehouse cannot fulfill the full cart, suggest a deterministic split plan to sellers so they can create multiple warehouse-specific orders instead of losing the sale.

## Core Invariants

Keep existing invariants unchanged:

1. One persisted order maps to one fulfillment warehouse.
2. Routing authority remains server-side at create time.
3. City policy visibility/eligibility and priority rules remain the source of truth.

Current canonical paths enforcing these rules:

- Single-warehouse route engine: `src/lib/fulfillment-routing/route-order.ts`
- Create-order authority and transaction checks: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`
- Seller create flow using shared preview/create actions: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`

## Product Behavior

### Trigger

1. Seller requests route preview for current city + cart.
2. If single route exists: keep current flow.
3. If single route does not exist because no warehouse can fulfill all items, call split suggestion preview.

### Seller Experience

Show a clear suggestion panel:

- "No single warehouse can fulfill this cart."
- "Suggested split: N orders"
- per-order card: warehouse, items, subtotal, delivery fee, total.
- combined summary: product total, delivery total, grand total.

Do not auto-create split orders. Seller must confirm explicitly.

### Safety Messaging

Before confirmation, show operational warning:

- customer may receive separate deliveries,
- multiple tracking states may exist,
- total delivery fees may increase versus single-order path.

## Service Blueprint

## 1) Planner (new)

Add a split planning service under fulfillment routing.

Suggested path:

- `src/lib/fulfillment-routing/plan-split-order.ts`

Suggested input:

- `destinationCityId`
- `items[{ variantAssignmentId, quantity }]`
- `sellerScoped`
- `maxSplitOrders` (default 3)

Suggested output:

- `canSplit: boolean`
- `orders[]` where each order contains:
  - warehouse snapshot,
  - delivery fee snapshot,
  - assigned items,
  - subtotal/total
- `unassignedItems[]`
- `reason` for failure (`NO_ELIGIBLE_CANDIDATE`, `INSUFFICIENT_TOTAL_STOCK`, `SPLIT_LIMIT_EXCEEDED`)

## 2) Server actions (shared)

Add two shared actions in admin order new actions module:

- `previewSplitOrderPlan(...)`
- `createSplitOrders(...)`

Suggested path:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`

Both actions must enforce `requirePermission("orders:create")` (permissions-first RBAC).

## 3) Seller UI integration

Extend seller create page to call split preview when single preview fails.

Suggested path:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`

### Algorithm (MVP)

Use deterministic greedy assignment that prioritizes policy correctness and low operational complexity.

1. Build candidate warehouses with existing city policy gates and ranking fields (local bucket, city priority, global warehouse priority, fee).
2. Build availability map per variant per candidate.
3. Quick fail if aggregated candidate stock cannot cover total requested quantity.
4. Assign cart lines in constrained-first order:
   - lines with fewer eligible warehouses first,
   - larger quantities first.
5. Prefer reusing already-selected warehouse when rank delta is small (to reduce split count).
6. Enforce `maxSplitOrders`; if exceeded, fail with explicit reason.

MVP scope: assign full cart line to one warehouse (no same-line quantity splitting).

Phase 2: allow quantity-level splitting for a single variant line if needed.

## Transactional Create Strategy

`createSplitOrders` must be server-authoritative and re-plan inside transaction.

1. Recompute split plan from city + requested items.
2. Revalidate stock per assigned `warehouseStockId`.
3. Create one order row per planned warehouse assignment.
4. Create corresponding order items and stock movements per order status.
5. If any child order fails, rollback entire split creation.

This prevents stale preview mismatches and partial writes.

## Data Model Recommendation

Add optional grouping entity for observability and support tooling.

Suggested schema extension:

- `OrderSplitGroup`
  - `id`
  - `createdByUserId`
  - `sellerId`
  - `destinationCityId`
  - `notes`
  - timestamps
- `Order.splitGroupId` nullable FK

Benefits:

- easy UI linking between child orders,
- cleaner reporting on split-order rate and outcomes,
- support/debug traceability.

## Observability

Track split planner and creation metrics:

- split preview attempts,
- preview success/failure reason,
- average split count,
- split order create success/failure,
- stock drift invalidation rate between preview and create.

Activity logging path remains shared order activity logging in create flow.

## Rollout Plan

### Phase 1: Suggestion only (no create)

- Implement planner and preview action.
- Show suggestion UI only when single route fails.
- Feature flag gating recommended.

### Phase 2: Create split orders

- Add transactional `createSplitOrders`.
- Add confirmation UX with operational warning.

### Phase 3: Grouping + reporting

- Add `OrderSplitGroup` model.
- Add admin/seller visibility for grouped child orders.

### Phase 4: Advanced optimization (optional)

- Quantity-level split for same variant line.
- Optional optimization target: minimize total delivery fee under split cap.

## Test Matrix

### Unit

- split planner full-coverage success with 2-3 warehouses,
- deterministic assignment stability,
- strict city eligibility/visibility enforcement,
- split cap rejection behavior,
- no-split suggestion when single route exists.

Suggested path:

- `tests/unit/fulfillment-split-routing.test.ts`

### Integration

- preview single-route fail then split suggestion success,
- create split orders success with per-child stock effects,
- create split orders rollback on stock drift,
- city policy drift between preview and create.

Suggested path:

- `tests/integration/order-create-split-routing.test.ts`

### E2E

- seller flow: route fail -> split suggestion -> confirm -> redirected with multiple created orders.

Suggested path:

- `tests/e2e/seller-order-create-flow.spec.ts`

## Open Decisions

1. Should split suggestion be seller-only first, or also exposed in admin create flow from day one?
2. What is the maximum allowed split count for production (`2` or `3`)?
3. Do we require explicit customer-facing annotation in order notes for all split children?
4. Should we block split creation when combined delivery fee exceeds configurable threshold?
