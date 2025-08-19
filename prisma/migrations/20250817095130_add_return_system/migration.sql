/*
  Warnings:

  - Added the required column `batchId` to the `Return` table without a default value. This is not possible if the table is not empty.
  - Added the required column `returnPrice` to the `Return` table without a default value. This is not possible if the table is not empty.
  - Added the required column `totalPrice` to the `Return` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Return" ADD COLUMN     "batchId" INTEGER NOT NULL,
ADD COLUMN     "returnPrice" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "totalPrice" DOUBLE PRECISION NOT NULL;

-- CreateTable
CREATE TABLE "ReturnBatch" (
    "id" SERIAL NOT NULL,
    "adminId" TEXT NOT NULL,
    "totalPrice" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReturnBatch_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ReturnBatch" ADD CONSTRAINT "ReturnBatch_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Return" ADD CONSTRAINT "Return_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ReturnBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
