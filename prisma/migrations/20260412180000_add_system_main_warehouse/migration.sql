-- Add system warehouse metadata for main warehouse cutover
CREATE TYPE "WarehouseSystemType" AS ENUM ('MAIN');

ALTER TABLE "Warehouse"
ADD COLUMN "isSystem" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "systemType" "WarehouseSystemType";

CREATE UNIQUE INDEX "Warehouse_systemType_key" ON "Warehouse"("systemType");
CREATE INDEX "Warehouse_isSystem_idx" ON "Warehouse"("isSystem");
