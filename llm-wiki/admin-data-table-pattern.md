# Admin DataTable Pattern

## Purpose

Reference implementation for server-driven admin tables using the shared DataTable stack (`useDataTable`, toolbar filters/sort, server queries).

Primary reference: products list.

## Canonical Example

- Page: `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/page.tsx`
- Validation: `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_lib/validations.ts`
- Query: `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_lib/queries.ts`
- Client table: `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_components/products-table.tsx`

Product variant templates also follow this pattern for localized copy and a server-side variant-type faceted filter:

- Page: `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/page.tsx`
- Validation: `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/_lib/validations.ts`
- Query/counts: `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/_lib/queries.ts`
- Client table/columns: `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/_components/product-variants-table.tsx`

## Required Flow

1. Parse URL query params with a Zod schema on the server page (`get*Schema.parse(searchParams)`).
2. Pass parsed search object into server query function (`get*`).
3. Server query builds:
   - `where` from filter params,
   - `orderBy` from parsed sort values,
   - pagination (`skip`/`take`),
   - `{ data, pageCount, totalCount/total }` return shape.
4. Client table uses `React.use(promises)` then calls `useDataTable` with:
   - `data`,
   - `pageCount`,
   - `filteredRowCount`, `totalRowCount`,
   - `shallow: false` and `clearOnDefault: true` for URL-state syncing.
5. Column `meta` drives toolbar filters (`variant`, `options`, placeholders/icons).
6. `DataTableSortList` writes `sort` query-state used by server query.

## Query-Param Contracts

### Filters

- Filter values can arrive as:
  - `string[]` (repeated query params), or
  - `string` (comma-separated values).
- Parsing helper must support both forms.

Example robust helper shape:

- `(value: string | string[] | undefined) => string[]`
- normalize to array, split by comma, trim, drop empties.

### Sort

- `useDataTable` emits sort IDs that can include computed/action columns.
- Server query **must sanitize** sort field IDs before building `orderBy`.
- Only persisted DB fields (or explicit mapped nested fields) should be allowed.

If invalid/computed sort IDs are sent directly to Prisma, query can fail and UI shows "No results" while stats/cards still show non-zero values.

## Known Failure Mode (Observed)

### Symptom

- Status filter count shows large number (e.g., active cities = 920), but table body is empty (`No results`).

### Root Causes

1. Filter parser only accepted `string[]` while table emitted `string` in some paths.
2. Server sort attempted Prisma `orderBy` using computed column IDs (`references`, `activePricing`, etc.).

### Fix Pattern

1. Accept `string | string[] | undefined` for filter parsing.
2. Add server-side sort whitelist and ignore computed/action columns.

## Suspense + URL State

- For some pages, adding `key={JSON.stringify(searchParams)}` to the suspense/table boundary helps force remount on query changes and avoids stale table render state.

Example applied in company city mappings page:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/page.tsx`

## Dropdown Menu -> Dialog Pattern

When a row action opens a dialog from a `DropdownMenuItem`, do not rely on a plain `onClick` inside an uncontrolled Radix dropdown. That can leave focus/overlay state in a bad state and make the UI appear frozen.

Use the products list pattern instead:

1. Control the dropdown with local `open` state.
2. Handle the action from `DropdownMenuItem onSelect`.
3. Close the dropdown first.
4. Open the dialog on the next frame or through parent row-action state.

Reference implementations:

- Product list row action state handoff:
  `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_components/products-table-columns.tsx`
- Purchase transfer row action:
  `src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/_components/purchase-batch-actions.tsx`

## Do/Don't

### Do

- Keep query parsing deterministic and tolerant of both scalar/array URL forms.
- Whitelist sortable fields in server query.
- Return fallback empty payload on caught errors, but log real error server-side.

### Don't

- Pass arbitrary `sort` IDs directly to Prisma `orderBy`.
- Assume all multi-select filter params arrive as arrays.
