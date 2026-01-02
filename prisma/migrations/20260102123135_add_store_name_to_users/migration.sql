/*
  Warnings:

  - A unique constraint covering the columns `[storeName]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "storeName" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_storeName_key" ON "User"("storeName");
