# Warehouse Fulfillment System

## Related Notes

- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Fulfillment Routing Evolution Notes](./fulfillment-routing-evolution-notes.md)
- [Main Warehouse Strategy](./main-warehouse-strategy.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)

## Scope

This page documents how stock flows today between main stock, warehouses, and order fulfillment.

## Core Data Model

- `Warehouse` is the operational fulfillment unit with one optional active delivery company link (`deliveryCompanyId`), manager assignments, warehouse stock, and fulfilled orders (`prisma/schema.prisma:432`).
- `MainStock` stores central inventory at variant-assignment level (`prisma/schema.prisma:635`).
- `WarehouseStock` stores per-warehouse inventory with `reservedQuantity` for pending/unconfirmed reservations (`prisma/schema.prisma:613`).
- `StockMovement` is the audit ledger for transfers, sales, returns, and adjustments across locations (`prisma/schema.prisma:650`).
- `StockRequest` supports warehouse requests from `MAIN_STOCK` or another `WAREHOUSE` (`prisma/schema.prisma:690`, `prisma/schema.prisma:758`).
- `Order` requires `fulfillmentWarehouseId` (non-null), so each order is explicitly tied to one warehouse (`prisma/schema.prisma:1262`).
- `OrderItem` requires `warehouseStockId`, meaning item-level fulfillment is warehouse-stock anchored (`prisma/schema.prisma:1314`).

## Stock Flow Today

### Main Stock -> Warehouse Transfer

- Admin transfer flow reads from main stock and decrements `mainStock.quantity`, upserts destination `warehouseStock.quantity`, and writes `StockMovement(type=TRANSFER)` (`src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions.ts`).
- Transfer validation uses real-time available quantity (`quantity - reservedQuantity`) from main stock before commit (`src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions.ts`).
- Transfer commit runs inside a bounded interactive transaction (`timeout: 60000`, `maxWait: 10000`) to avoid default 5s expiry during multi-item transfer batches (`src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions.ts`).

### Warehouse -> Warehouse / Main Stock Requests

- Warehouse managers create stock requests choosing `sourceType` (`MAIN_STOCK` or `WAREHOUSE`) (`src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/actions.ts`).
- Admin fulfillment updates stocks according to source type and writes transfer movements (`src/components/dashboards/stock-requests/_lib/actions.ts`).
- Stock-request fulfillment and completion transactions run with extended interactive transaction budget (`timeout: 60000`, `maxWait: 10000`) to avoid Prisma expiry on multi-item transfers (`src/components/dashboards/stock-requests/_lib/actions.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions.ts`).

## Order Fulfillment Coupling

- Order creation (admin/seller/warehouse UIs) ultimately uses shared admin action `createOrder`, which persists `fulfillmentWarehouseId` on order and `warehouseStockId` on each item (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`).
- Order status transitions (`NOT_CONFIRMED`/`FORCE_CONFIRMED`/`CONFIRMED`) control whether stock is only reserved or actually decremented; transitions and reversions create `StockMovement` audit rows (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`).

## Delivery Coupling with Warehouse

- Each warehouse can be configured with one delivery company (`src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`).
- `DeliveryFee` remains a transitional compatibility layer for provider anchor/reference, while route pricing authority is city-owned policy (`CityPricingPolicy` / `CityWarehousePricingOverride`) (`prisma/schema.prisma:1028`).
- Warehouse city visibility/eligibility for order city selection is owned by `CityWarehousePolicy` (`prisma/schema.prisma:1010`).
- `DeliveryFeeWarehouse` remains only for legacy local-fee linking concerns and transitional compatibility.
- Sending to delivery preserves warehouse context:
  - External delivery writes `DeliveryOrder.warehouseId` and uses the fulfillment warehouse's company (`src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions.ts`, `prisma/schema.prisma:1049`).
  - Internal delivery path also anchors to warehouse and local-fee-linked city eligibility (`src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions.ts`).

## Current Architectural Constraints

- Orders cannot exist without a warehouse (`Order.fulfillmentWarehouseId` required).
- Order items cannot exist without warehouse stock (`OrderItem.warehouseStockId` required).
- Processing/delivery/admin reporting and many filters assume warehouse-centric fulfillment IDs.
- Delivery company and city support resolution is warehouse-scoped in current logic.
