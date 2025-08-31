/*
  Warnings:

  - You are about to drop the column `finalPrice` on the `Order` table. All the data in the column will be lost.
  - Added the required column `deliveryFeeAmount` to the `Order` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Order" DROP COLUMN "finalPrice",
ADD COLUMN     "deliveryFeeAmount" DOUBLE PRECISION NOT NULL;
