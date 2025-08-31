/*
  Warnings:

  - A unique constraint covering the columns `[city,warehouseId,deliveryType]` on the table `DeliveryFee` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "DeliveryFee_city_warehouseId_key";

-- AlterTable
ALTER TABLE "DeliveryFee" ADD COLUMN     "localFee" DOUBLE PRECISION;

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryFee_city_warehouseId_deliveryType_key" ON "DeliveryFee"("city", "warehouseId", "deliveryType");
