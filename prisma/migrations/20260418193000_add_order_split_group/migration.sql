-- Add split-order grouping for multi-warehouse order fallback

CREATE TABLE "OrderSplitGroup" (
  "id" TEXT NOT NULL,
  "sellerId" TEXT NOT NULL,
  "customerId" INTEGER,
  "destinationCityId" INTEGER,
  "createdById" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "OrderSplitGroup_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Order"
ADD COLUMN "splitGroupId" TEXT;

CREATE INDEX "OrderSplitGroup_sellerId_createdAt_idx"
  ON "OrderSplitGroup"("sellerId", "createdAt");

CREATE INDEX "OrderSplitGroup_destinationCityId_createdAt_idx"
  ON "OrderSplitGroup"("destinationCityId", "createdAt");

CREATE INDEX "Order_splitGroupId_idx"
  ON "Order"("splitGroupId");

ALTER TABLE "OrderSplitGroup"
ADD CONSTRAINT "OrderSplitGroup_sellerId_fkey"
FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OrderSplitGroup"
ADD CONSTRAINT "OrderSplitGroup_customerId_fkey"
FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "OrderSplitGroup"
ADD CONSTRAINT "OrderSplitGroup_destinationCityId_fkey"
FOREIGN KEY ("destinationCityId") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "OrderSplitGroup"
ADD CONSTRAINT "OrderSplitGroup_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Order"
ADD CONSTRAINT "Order_splitGroupId_fkey"
FOREIGN KEY ("splitGroupId") REFERENCES "OrderSplitGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
