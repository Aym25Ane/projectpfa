/*
  Warnings:

  - A unique constraint covering the columns `[reference]` on the table `DeliveryFee` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `reference` to the `DeliveryFee` table without a default value. This is not possible if the table is not empty.
  - Added the required column `returnFee` to the `DeliveryFee` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "DeliveryFee" ADD COLUMN     "reference" TEXT NOT NULL,
ADD COLUMN     "returnFee" DOUBLE PRECISION NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryFee_reference_key" ON "DeliveryFee"("reference");
