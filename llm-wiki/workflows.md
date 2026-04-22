# Workflows

## Ingest Workflow (for Agents)

When meaningful code or behavior changes are introduced:

1. read affected code in `src/`, `prisma/`, and `scripts/`,
2. update relevant wiki pages,
3. update `index.md` links if new pages are added,
4. append a dated entry in `log.md`.

## Query Workflow (for Agents)

When answering questions:

1. read `llm-wiki/index.md` first,
2. use wiki pages for fast context,
3. verify critical behavior in code,
4. cite file paths from implementation in answers.

For fulfillment/routing topics, pivot quickly using:

- [Warehouse Fulfillment System](./warehouse-fulfillment-system.md)
- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Main Warehouse Strategy](./main-warehouse-strategy.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)

## Lint Workflow (for Agents)

Periodically perform a wiki quality pass:

- detect stale claims,
- identify missing links,
- check orphan pages,
- add new page stubs when recurring gaps appear.

Record lint passes in `log.md`.
