# Architecture

## Runtime Shape

- App layer: Next.js App Router under `src/app`.
- Data layer: Prisma models and migrations under `prisma/`.
- Async layer: workers and queues for background processing.

## Route Topology

Localized routes are grouped by layout and role surfaces.

- Dashboard layout routes host most operational UI.
- Delivery and plain layouts isolate specialized flows.

## Authorization

- Auth handled by NextAuth v5.
- RBAC checks are enforced server-side via permission utilities and action-level guards.
- Session invalidation uses a session version strategy.

## Data Model Themes

- Product and variant-centric catalog model.
- Warehouse and stock movement tracing.
- Order lifecycle and delivery integration/status mapping.
- POS flows separated from online order lifecycle.

See detailed domain notes:

- [Warehouse Fulfillment System](./warehouse-fulfillment-system.md)
- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Main Warehouse Strategy](./main-warehouse-strategy.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)
- [Testing Strategy](./testing-strategy.md)
- [City-Owned Routing Schema Plan](./city-owned-routing-schema-plan.md)

## Integration Points

- External delivery and messaging integrations.
- Notification integrations.
- File upload and transactional email services.

## Operational Rule

When documenting architecture changes:

1. update this page,
2. add or update a topic page,
3. append `llm-wiki/log.md`.
