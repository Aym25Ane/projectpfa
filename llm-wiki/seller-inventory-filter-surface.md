# Seller Inventory Filter Surface

## Scope

This note tracks the seller inventory list filter/search surface at:

- `'/dashboards/seller/inventory'`

It covers the client-side query-state contract and the current compact UI treatment for:

- search,
- sort selection,
- stock/category/order filters,
- result count display.

## Query-State Contract

The seller inventory list is driven from URL search params and reloads products client-side when they change.

Current params:

- `search`
- `category`
- `stockLevel`
- `sort`
- `order`
- `page`
- `limit`

Filter updates:

- are applied through `router.push(...)`,
- clear the `page` param on every filter mutation,
- debounce text search before updating the URL,
- preserve the existing product-loading and infinite-scroll behavior.

Canonical paths:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/_components/inventory-filters.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/_components/inventory-content.tsx`

## Current UI Treatment

- Search/filter UX follows a compact inline toolbar rather than a detached sheet-first layout.
- The main bar contains:
  - search input,
  - desktop sort pills,
  - filter toggle with active-count badge.
- Mobile keeps sort pills on a separate horizontal row below the main search bar.
- Extra filters open inline beneath the toolbar and expose:
  - stock status chips,
  - category chips,
  - ascending/descending order buttons.
- The footer keeps:
  - full reset,
  - apply/close action.

## Localization

Seller inventory filter copy is sourced from dashboard dictionaries under:

- `src/data/dictionaries/en/dashboards/seller.json`
- `src/data/dictionaries/fr/dashboards/seller.json`
- `src/data/dictionaries/ar/dashboards/seller.json`

The filter dictionary includes:

- search placeholder,
- filter/apply/clear labels,
- stock/category/order labels,
- sort labels,
- localized result-count strings.
