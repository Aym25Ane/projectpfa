/*
  Warnings:

  - A unique constraint covering the columns `[cartHoldId]` on the table `POSSale` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "POSCartHoldStatus" AS ENUM ('ACTIVE', 'CONVERTED', 'CANCELLED', 'EXPIRED');

-- AlterTable
ALTER TABLE "POSSale" ADD COLUMN     "cartHoldId" TEXT;

-- CreateTable
CREATE TABLE "POSCartHold" (
    "id" TEXT NOT NULL,
    "holdNumber" TEXT NOT NULL,
    "warehouseId" INTEGER NOT NULL,
    "cashierId" TEXT NOT NULL,
    "customerName" TEXT,
    "customerPhone" TEXT,
    "notes" TEXT,
    "status" "POSCartHoldStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3),
    "convertedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "POSCartHold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "POSCartHoldItem" (
    "id" SERIAL NOT NULL,
    "holdId" TEXT NOT NULL,
    "productId" INTEGER NOT NULL,
    "productVariantAssignmentId" INTEGER NOT NULL,
    "warehouseStockId" INTEGER NOT NULL,
    "productName" TEXT NOT NULL,
    "variantName" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "imageUrl" TEXT,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DOUBLE PRECISION NOT NULL,
    "customerPrice" DOUBLE PRECISION NOT NULL,
    "bulkPrice" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "POSCartHoldItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "POSCartHold_holdNumber_key" ON "POSCartHold"("holdNumber");

-- CreateIndex
CREATE INDEX "POSCartHold_warehouseId_status_idx" ON "POSCartHold"("warehouseId", "status");

-- CreateIndex
CREATE INDEX "POSCartHold_cashierId_status_idx" ON "POSCartHold"("cashierId", "status");

-- CreateIndex
CREATE INDEX "POSCartHoldItem_holdId_idx" ON "POSCartHoldItem"("holdId");

-- CreateIndex
CREATE INDEX "POSCartHoldItem_warehouseStockId_idx" ON "POSCartHoldItem"("warehouseStockId");

-- CreateIndex
CREATE UNIQUE INDEX "POSSale_cartHoldId_key" ON "POSSale"("cartHoldId");

-- AddForeignKey
ALTER TABLE "POSSale" ADD CONSTRAINT "POSSale_cartHoldId_fkey" FOREIGN KEY ("cartHoldId") REFERENCES "POSCartHold"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "POSCartHold" ADD CONSTRAINT "POSCartHold_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "POSCartHold" ADD CONSTRAINT "POSCartHold_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "POSCartHoldItem" ADD CONSTRAINT "POSCartHoldItem_holdId_fkey" FOREIGN KEY ("holdId") REFERENCES "POSCartHold"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "POSCartHoldItem" ADD CONSTRAINT "POSCartHoldItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "POSCartHoldItem" ADD CONSTRAINT "POSCartHoldItem_productVariantAssignmentId_fkey" FOREIGN KEY ("productVariantAssignmentId") REFERENCES "ProductVariantAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "POSCartHoldItem" ADD CONSTRAINT "POSCartHoldItem_warehouseStockId_fkey" FOREIGN KEY ("warehouseStockId") REFERENCES "WarehouseStock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
