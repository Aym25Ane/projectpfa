-- Add multi-warehouse assignments for delivery personnel while preserving the
-- existing primary warehouse column on "DeliveryPersonnel".

CREATE TABLE "DeliveryPersonnelWarehouse" (
    "deliveryPersonnelId" TEXT NOT NULL,
    "warehouseId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryPersonnelWarehouse_pkey" PRIMARY KEY ("deliveryPersonnelId", "warehouseId")
);

CREATE INDEX "DeliveryPersonnelWarehouse_warehouseId_idx"
ON "DeliveryPersonnelWarehouse"("warehouseId");

ALTER TABLE "DeliveryPersonnelWarehouse"
ADD CONSTRAINT "DeliveryPersonnelWarehouse_deliveryPersonnelId_fkey"
FOREIGN KEY ("deliveryPersonnelId") REFERENCES "DeliveryPersonnel"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DeliveryPersonnelWarehouse"
ADD CONSTRAINT "DeliveryPersonnelWarehouse_warehouseId_fkey"
FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "DeliveryPersonnelWarehouse" ("deliveryPersonnelId", "warehouseId", "createdAt")
SELECT dp."id", dp."warehouseId", CURRENT_TIMESTAMP
FROM "DeliveryPersonnel" dp
ON CONFLICT ("deliveryPersonnelId", "warehouseId") DO NOTHING;
