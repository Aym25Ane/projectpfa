-- Add CHECK constraints to prevent negative stock quantities
-- This is the ultimate safety net against race conditions and missing application-level checks

-- WarehouseStock: quantity must never go below 0
ALTER TABLE "WarehouseStock"
ADD CONSTRAINT "warehouse_stock_quantity_non_negative"
CHECK ("quantity" >= 0);

-- WarehouseStock: reservedQuantity must never go below 0
ALTER TABLE "WarehouseStock"
ADD CONSTRAINT "warehouse_stock_reserved_non_negative"
CHECK ("reservedQuantity" >= 0);

-- MainStock: quantity must never go below 0
ALTER TABLE "MainStock"
ADD CONSTRAINT "main_stock_quantity_non_negative"
CHECK ("quantity" >= 0);

-- MainStock: reservedQuantity must never go below 0
ALTER TABLE "MainStock"
ADD CONSTRAINT "main_stock_reserved_non_negative"
CHECK ("reservedQuantity" >= 0);
