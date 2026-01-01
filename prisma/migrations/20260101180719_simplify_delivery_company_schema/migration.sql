/*
  Warnings:

  - You are about to drop the column `cityId` on the `DeliveryFee` table. All the data in the column will be lost.
  - You are about to drop the `DeliveryCompanyCity` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `WarehouseDeliveryCompany` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "DeliveryCompanyCity" DROP CONSTRAINT "DeliveryCompanyCity_companyId_fkey";

-- DropForeignKey
ALTER TABLE "DeliveryFee" DROP CONSTRAINT "DeliveryFee_cityId_fkey";

-- DropForeignKey
ALTER TABLE "WarehouseDeliveryCompany" DROP CONSTRAINT "WarehouseDeliveryCompany_companyId_fkey";

-- DropForeignKey
ALTER TABLE "WarehouseDeliveryCompany" DROP CONSTRAINT "WarehouseDeliveryCompany_warehouseId_fkey";

-- DropIndex
DROP INDEX "DeliveryFee_companyId_cityId_idx";

-- AlterTable
ALTER TABLE "DeliveryFee" DROP COLUMN "cityId";

-- AlterTable
ALTER TABLE "Warehouse" ADD COLUMN     "deliveryCompanyId" INTEGER;

-- DropTable
DROP TABLE "DeliveryCompanyCity";

-- DropTable
DROP TABLE "WarehouseDeliveryCompany";

-- CreateIndex
CREATE INDEX "DeliveryFee_companyId_idx" ON "DeliveryFee"("companyId");

-- AddForeignKey
ALTER TABLE "Warehouse" ADD CONSTRAINT "Warehouse_deliveryCompanyId_fkey" FOREIGN KEY ("deliveryCompanyId") REFERENCES "DeliveryCompany"("id") ON DELETE SET NULL ON UPDATE CASCADE;
