-- CreateEnum
CREATE TYPE "DeliveryType" AS ENUM ('LOCAL', 'INTER_CITY');

-- AlterTable
ALTER TABLE "DeliveryFee" ADD COLUMN     "deliveryType" "DeliveryType" NOT NULL DEFAULT 'INTER_CITY';
