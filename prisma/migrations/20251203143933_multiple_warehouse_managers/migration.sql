/*
  Warnings:

  - You are about to drop the column `managerId` on the `Warehouse` table. All the data in the column will be lost.
  - This migration preserves existing manager relationships by migrating data before dropping the column.

*/

-- Step 1: Add the new column on User table first
ALTER TABLE "User" ADD COLUMN "managedWarehouseId" INTEGER;

-- Step 2: Migrate existing manager relationships from Warehouse.managerId to User.managedWarehouseId
-- This preserves the existing manager assignments
UPDATE "User" u
SET "managedWarehouseId" = w.id
FROM "Warehouse" w
WHERE w."managerId" = u.id;

-- Step 3: Drop the old foreign key constraint
ALTER TABLE "Warehouse" DROP CONSTRAINT IF EXISTS "Warehouse_managerId_fkey";

-- Step 4: Drop the unique index on managerId
DROP INDEX IF EXISTS "Warehouse_managerId_key";

-- Step 5: Now safe to drop the managerId column since data has been migrated
ALTER TABLE "Warehouse" DROP COLUMN "managerId";

-- Step 6: Add the new foreign key constraint from User to Warehouse
ALTER TABLE "User" ADD CONSTRAINT "User_managedWarehouseId_fkey" FOREIGN KEY ("managedWarehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;
