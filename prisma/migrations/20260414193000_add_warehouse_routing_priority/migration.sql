-- Add global routing priority fallback for warehouses
ALTER TABLE "Warehouse"
ADD COLUMN "routingPriority" INTEGER NOT NULL DEFAULT 0;
