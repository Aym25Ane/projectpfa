---
name: Internal delivery local-links cleanup
about: Track cleanup of the transitional city local-links data model
title: "Cleanup: separate city local links from pricing overrides"
labels: Feature
assignees: ""
---

## Summary

Clean up the internal-delivery local-links model so city-to-warehouse local eligibility no longer depends on `CityWarehousePricingOverride`.

## Background

Current behavior is correct, but the data model is still transitional:

- the Cities admin UI exposes `Linked Warehouses (Local Links)`
- that UI currently writes to `CityWarehousePricingOverride`
- routing now interprets those rows as the internal/local-link signal

This means one table is carrying two meanings at once:

1. warehouse is locally linked to the city
2. warehouse has city-specific pricing override values

## Current implementation

- UI writes `linkedWarehouseIds` in:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/actions.ts`
- form state reads local links from:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/create-city-sheet.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/update-city-sheet.tsx`
- schema currently stores those links in:
  - `prisma/schema.prisma` model `CityWarehousePricingOverride`
- routing currently treats active override rows as local/internal eligibility in:
  - `src/lib/city-routing-policy/resolve-city-pricing.ts`

## Problem

`CityWarehousePricingOverride` is a pricing-oriented name and should not be the long-term source of truth for local-link eligibility.

This overload creates avoidable confusion:

- admin "Local Links" are not represented by a dedicated local-link relation
- pricing overrides and routing eligibility are coupled together
- future pricing changes can accidentally become routing semantics
- the codebase is harder to reason about because naming does not match product intent

## Target behavior

- local/internal eligibility should come from an explicit city-to-warehouse link model
- pricing overrides should remain pricing-only
- routing should use the explicit local-link model for default internal eligibility
- Cities admin should read/write the explicit local-link model directly

## Proposed implementation

1. Add a dedicated relation for city local links.
   - Suggested name: `CityLocalWarehouseLink`
   - Minimum fields: `cityId`, `warehouseId`, `isActive`, timestamps

2. Migrate existing active local-link semantics from `CityWarehousePricingOverride`.
   - Existing linked warehouse pairs should be preserved

3. Update Cities admin create/edit flows.
   - `linkedWarehouseIds` should read/write the new relation

4. Update routing/defaulting logic.
   - internal/local defaulting should use the new relation
   - pricing resolution should only use pricing policy / override tables

5. Keep backward compatibility during rollout if needed.
   - temporary dual-read is acceptable during migration

## Acceptance criteria

- Cities `Local Links` no longer depend on `CityWarehousePricingOverride`
- Routing internal/local defaulting no longer depends on `CityWarehousePricingOverride`
- `CityWarehousePricingOverride` is used only for pricing override semantics
- Existing local links are preserved after migration
- Processing orders still default to internal when destination city is linked to fulfillment warehouse
- Manual admin override between internal and external still works unchanged

## Risks / open questions

- decide whether the long-term source should be a new relation or an expanded `CityWarehousePolicy`
- ensure no existing fee-override behavior regresses during migration
- verify all read paths across admin orders, delivery app, and any order-edit flows

## References

- `llm-wiki/internal-delivery-routing-and-company-decoupling-plan.md`
- `prisma/schema.prisma`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/actions.ts`
- `src/lib/city-routing-policy/resolve-city-pricing.ts`
