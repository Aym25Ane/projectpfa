-- Wave B cleanup: remove legacy DeliveryFeeWarehouse junction table
-- City visibility/eligibility is owned by CityWarehousePolicy
-- Warehouse-level local fee linkage is owned by CityWarehousePricingOverride

DROP TABLE IF EXISTS "DeliveryFeeWarehouse";
