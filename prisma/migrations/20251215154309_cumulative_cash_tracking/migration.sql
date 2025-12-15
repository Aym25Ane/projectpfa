/*
  Migration: Cumulative Cash Tracking
  
  Changes:
  - Replaces daily CashRegisterSession with WarehouseCashBalance (one per warehouse)
  - CashWithdrawal now links directly to Warehouse instead of Session
*/

-- Step 1: Add warehouseId to CashWithdrawal (nullable first)
ALTER TABLE "CashWithdrawal" ADD COLUMN "warehouseId" INTEGER;

-- Step 2: Migrate existing withdrawals - get warehouseId from their session
UPDATE "CashWithdrawal" cw 
SET "warehouseId" = crs."warehouseId"
FROM "CashRegisterSession" crs 
WHERE cw."sessionId" = crs."id";

-- Step 3: Make warehouseId required
ALTER TABLE "CashWithdrawal" ALTER COLUMN "warehouseId" SET NOT NULL;

-- Step 4: Drop old foreign keys and indexes
ALTER TABLE "CashWithdrawal" DROP CONSTRAINT "CashWithdrawal_sessionId_fkey";
DROP INDEX "CashWithdrawal_sessionId_idx";

-- Step 5: Drop sessionId column
ALTER TABLE "CashWithdrawal" DROP COLUMN "sessionId";

-- Step 6: Drop old CashRegisterSession foreign keys
ALTER TABLE "CashRegisterSession" DROP CONSTRAINT "CashRegisterSession_openedById_fkey";
ALTER TABLE "CashRegisterSession" DROP CONSTRAINT "CashRegisterSession_warehouseId_fkey";

-- Step 7: Drop CashRegisterSession table
DROP TABLE "CashRegisterSession";

-- Step 8: Create new WarehouseCashBalance table
CREATE TABLE "WarehouseCashBalance" (
    "id" SERIAL NOT NULL,
    "warehouseId" INTEGER NOT NULL,
    "initialBalance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "initializedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "initializedById" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WarehouseCashBalance_pkey" PRIMARY KEY ("id")
);

-- Step 9: Create indexes
CREATE UNIQUE INDEX "WarehouseCashBalance_warehouseId_key" ON "WarehouseCashBalance"("warehouseId");
CREATE INDEX "WarehouseCashBalance_warehouseId_idx" ON "WarehouseCashBalance"("warehouseId");
CREATE INDEX "CashWithdrawal_warehouseId_idx" ON "CashWithdrawal"("warehouseId");
CREATE INDEX "CashWithdrawal_withdrawnAt_idx" ON "CashWithdrawal"("withdrawnAt");

-- Step 10: Add foreign keys
ALTER TABLE "WarehouseCashBalance" ADD CONSTRAINT "WarehouseCashBalance_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WarehouseCashBalance" ADD CONSTRAINT "WarehouseCashBalance_initializedById_fkey" FOREIGN KEY ("initializedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CashWithdrawal" ADD CONSTRAINT "CashWithdrawal_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
