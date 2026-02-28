-- Allow multiple managers to be assigned to the same warehouse
-- Keeps one warehouse per manager (single nullable foreign key on User)
DROP INDEX IF EXISTS "User_managedWarehouseId_key";
