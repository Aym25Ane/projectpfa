# Warehouse Routing Priority Admin

This document explains how warehouse routing mapping works, what each column means, and how the routing engine uses these values.

## Where To Configure

- Open the Warehouses table.
- In row actions, click `Routing priorities`.
- This opens:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-routing-mapping-sheet.tsx`

Related screens:

- Warehouse edit sheet has a separate global priority field (`Routing Priority`).
- City visibility (separate section) remains visibility-focused.

## Column Definitions

The routing sheet columns are:

| Column     | Stored in DB                     | Meaning                                                       | Routing impact                                                              |
| ---------- | -------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `City`     | `City.name`                      | Destination city row you are configuring for this warehouse   | Context only                                                                |
| `Mapped`   | `CityWarehousePolicy` row state  | Whether this warehouse is explicitly configured for this city | If off, this warehouse is effectively non-routable for that city when saved |
| `Priority` | `CityWarehousePolicy.priority`   | Per-city order for this warehouse (lower = higher priority)   | Used before warehouse global priority                                       |
| `Eligible` | `CityWarehousePolicy.isEligible` | Operational allow/deny for routing                            | Must be `true` to route                                                     |
| `Visible`  | `CityWarehousePolicy.isVisible`  | City selector visibility + routing gate                       | Must be `true` to route                                                     |
| `Overlap`  | computed only (not persisted)    | Count of other eligible+visible warehouses for same city      | Informational only                                                          |

## How These Columns Work Together

For a warehouse-city pair to be routable under explicit city policy mode:

- `Mapped = true`
- `Eligible = true`
- `Visible = true`

If you save `Mapped = false`, the backend persists non-routable state for that pair:

- `isEligible = false`
- `isVisible = false`
- `priority = 0`

Server action used for save:

- `saveWarehouseCityRoutingPolicies({ warehouseId, policies })`
- file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`

## Routing Engine Behavior

Main resolver:

- `resolveOrderRoute(...)`
- file: `src/lib/fulfillment-routing/route-order.ts`

At route time, engine does this:

1. Loads candidate active warehouses.
2. Loads city policy map (`CityWarehousePolicy`) for destination city.
3. If city has any policy rows, only warehouses with `isVisible && isEligible` are candidates.
4. Verifies candidate can fulfill full cart stock.
5. Applies local fee rule (local-first logic).
6. Ranks candidates using tuple:
   - local bucket (`LOCAL` first)
   - city priority (`CityWarehousePolicy.priority`)
   - warehouse global priority (`Warehouse.routingPriority`)
   - effective fee
   - preferred warehouse tie-break
   - warehouse id tie-break

## Two Different Priorities (Important)

There are two priority concepts:

1. **Warehouse edit sheet priority**
   - Field: `Warehouse.routingPriority`
   - Scope: global warehouse-level fallback
   - Used when city priorities tie or are missing

2. **Routing sheet per-city priority**
   - Field: `CityWarehousePolicy.priority`
   - Scope: city + warehouse pair
   - Stronger than global priority for that city

Rule of thumb:

- Per-city priority decides city behavior first.
- Global warehouse priority is fallback ordering only.

## No-Policy vs Policy Mode

- If a city has **no** `CityWarehousePolicy` rows at all:
  - engine allows all warehouses as fallback.
- If a city has **any** policy rows:
  - engine enforces explicit policy and requires `Visible && Eligible`.

## Performance and Pagination

- Routing sheet does not load all cities at once.
- It fetches paginated data (`getWarehouseRoutingMappingPage`) and appends on scroll.
- This avoids heavy payloads for large city datasets.

## Practical Examples

- You want a warehouse temporarily blocked for a city:
  - keep `Mapped = true`, set `Eligible = false`.
- You want it selectable later but hidden now:
  - set `Visible = false` (routing also excludes it).
- You want primary/secondary fallback chain:
  - set `Priority` values (`0`, `1`, `2`...).
- You want global tie-break preference:
  - adjust `Warehouse.routingPriority` in warehouse edit sheet.

## Validation Coverage

- Routing behavior:
  - `tests/unit/fulfillment-routing.test.ts`
  - `tests/integration/order-create-city-policy-routing.test.ts`
- Warehouse admin policy behavior:
  - `tests/integration/warehouse-routing-policy-admin.test.ts`

## FAQ

### Why do I have both `Eligible` and `Visible`?

- `Eligible` is an operational routing gate (can this warehouse serve this city now?).
- `Visible` controls selector visibility and is also required by current routing policy mode.
- Today, routing includes a warehouse only when both are true (when city policy rows exist).

### Why does one city show overlap?

`Overlap` means other warehouses are also eligible+visible for that city. This is expected in many-to-many fallback setups and helps avoid accidental single-point routing.

### Which priority should I edit most of the time?

- Use routing-sheet `Priority` for city-specific behavior.
- Use warehouse edit-sheet `Routing Priority` for broad global fallback ordering.











also on the UI I get this error Application error: a server-side exception has occurred while loading maroc-affiliate-network-984rpwu4v.vercel.app (see the server logs for more information).
Digest: 2510564617 [Image 1]  , look at the screenshot . I want actually to have a cutome error page , with a button to redirect to the support page so they can create a bug ticket , or even better an automatic ticket creation wihout even redirection , this ticket must contains ifos ( like the date the error happens and many more , so it would be easy for me as the dev to search for the logs ... ) what do you thing ? do you have any better idea ? d