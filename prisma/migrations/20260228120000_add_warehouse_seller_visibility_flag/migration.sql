-- Add seller dashboard visibility flag for warehouses
ALTER TABLE "Warehouse"
ADD COLUMN "isVisibleToSeller" BOOLEAN NOT NULL DEFAULT true;
