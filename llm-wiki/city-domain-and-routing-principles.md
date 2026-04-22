# City Domain and Routing Principles

## Related Notes

- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Warehouse Fulfillment System](./warehouse-fulfillment-system.md)
- [Main Warehouse Strategy](./main-warehouse-strategy.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)
- [Fulfillment Routing Evolution Notes](./fulfillment-routing-evolution-notes.md)
- [Wave B City + Routing Blueprint](./wave-b-city-routing-blueprint.md)
- [City-Owned Routing Schema Plan](./city-owned-routing-schema-plan.md)

## Context

After Main Warehouse cutover, seller ordering must become warehouse-agnostic.

Current delivery city handling is warehouse-first:

- seller picks warehouse first,
- city list is limited to that warehouse's delivery company,
- selected `deliveryFeeId` carries both pricing and provider city reference.

This model does not scale cleanly to backend auto-routing across multiple warehouses/companies.

## Confirmed Product Decisions (2026-04-12)

1. Seller/order UI should show exact delivery fee only after route is chosen.
2. Warehouse city visibility remains manually configurable per warehouse (current behavior retained).

## Confirmed Product Direction Update (2026-04-13)

The pricing and warehouse-link logic should move under the canonical city domain (platform-owned cities), instead of remaining delivery-company fee-first.

- City becomes the source of truth for fulfillment rules used by routing.
- Delivery companies keep integration mapping responsibilities (external city ID/name), not pricing ownership.
- Warehouse-city eligibility and city pricing are managed in city-domain admin surfaces.
- Existing `DeliveryFee` / `DeliveryFeeWarehouse` behavior is treated as transitional and will be migrated.

## Long-Term Architecture Direction

Adopt canonical city domain + company mapping separation:

- Canonical city identity for platform UX/routing decisions.
- Company-specific city references for integrations (external IDs/names).
- Fee policy modeled as city-owned routing policy, independent from provider-specific IDs.
- Warehouse city visibility retained as explicit admin configuration.

## Why This Is Needed

- Same city name can exist in multiple delivery companies with different external IDs.
- Integration APIs require company-specific city refs (`externalCityId` or equivalent).
- Routing must evaluate multiple candidate warehouses before selecting company/fee.

## Wave B Preconditions (City Layer)

Before full auto-routing rollout:

1. Define canonical city source for order creation UX.
2. Ensure deterministic mapping from canonical city -> provider city reference per company.
3. Keep warehouse-level city visibility as an additional filter on candidate warehouses.
4. Move fee derivation server-side after route selection (not from client-selected warehouse).
5. Shift city pricing and warehouse-city linking management from delivery-company fee tables to canonical city-domain tables.

## Guardrails

- Never rely on free-text city matching as the primary identity in routing decisions.
- Preserve compatibility with existing delivery handoff layer (`getExternalCityRef`) by mapping chosen route to company-specific city ref.
- Keep order transaction as authority for final route + stock + fee selection.
- During migration, avoid mixed authority: city-owned routing policy must be the only source used at create-order commit once cutover is enabled.
