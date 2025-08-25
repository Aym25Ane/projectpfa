/*
  Warnings:

  - You are about to drop the column `city` on the `Order` table. All the data in the column will be lost.
  - You are about to drop the column `deliveryFee` on the `Order` table. All the data in the column will be lost.
  - You are about to drop the column `purchaseId` on the `OrderItem` table. All the data in the column will be lost.
  - Added the required column `deliveryFeeId` to the `Order` table without a default value. This is not possible if the table is not empty.
  - Made the column `fulfillmentWarehouseId` on table `Order` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `warehouseStockId` to the `OrderItem` table without a default value. This is not possible if the table is not empty.
  - Made the column `productVariantAssignmentId` on table `OrderItem` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "Order" DROP CONSTRAINT "Order_fulfillmentWarehouseId_fkey";

-- DropForeignKey
ALTER TABLE "OrderItem" DROP CONSTRAINT "OrderItem_productVariantAssignmentId_fkey";

-- DropForeignKey
ALTER TABLE "OrderItem" DROP CONSTRAINT "OrderItem_purchaseId_fkey";

-- AlterTable
ALTER TABLE "Order" DROP COLUMN "city",
DROP COLUMN "deliveryFee",
ADD COLUMN     "deliveryFeeId" INTEGER NOT NULL,
ALTER COLUMN "fulfillmentWarehouseId" SET NOT NULL;

-- AlterTable
ALTER TABLE "OrderItem" DROP COLUMN "purchaseId",
ADD COLUMN     "warehouseStockId" INTEGER NOT NULL,
ALTER COLUMN "productVariantAssignmentId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "OrderItem_orderId_warehouseStockId_idx" ON "OrderItem"("orderId", "warehouseStockId");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_deliveryFeeId_fkey" FOREIGN KEY ("deliveryFeeId") REFERENCES "DeliveryFee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_fulfillmentWarehouseId_fkey" FOREIGN KEY ("fulfillmentWarehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_productVariantAssignmentId_fkey" FOREIGN KEY ("productVariantAssignmentId") REFERENCES "ProductVariantAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_warehouseStockId_fkey" FOREIGN KEY ("warehouseStockId") REFERENCES "WarehouseStock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
