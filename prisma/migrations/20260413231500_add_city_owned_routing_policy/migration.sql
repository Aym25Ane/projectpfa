-- Add city-owned routing policy schema (Wave B S1)

-- 1) Enums for city pricing and order pricing provenance
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'CityPricingModel'
  ) THEN
    CREATE TYPE "CityPricingModel" AS ENUM ('FLAT', 'FUTURE_DISTANCE', 'FUTURE_ZONE');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'OrderPricingSource'
  ) THEN
    CREATE TYPE "OrderPricingSource" AS ENUM ('CITY_POLICY', 'CITY_WAREHOUSE_OVERRIDE');
  END IF;
END $$;

-- 2) City warehouse eligibility/visibility policy
CREATE TABLE "CityWarehousePolicy" (
  "id" SERIAL NOT NULL,
  "cityId" INTEGER NOT NULL,
  "warehouseId" INTEGER NOT NULL,
  "isVisible" BOOLEAN NOT NULL DEFAULT true,
  "isEligible" BOOLEAN NOT NULL DEFAULT true,
  "priority" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CityWarehousePolicy_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CityWarehousePolicy_cityId_warehouseId_key"
  ON "CityWarehousePolicy"("cityId", "warehouseId");

CREATE INDEX "CityWarehousePolicy_warehouseId_isVisible_isEligible_idx"
  ON "CityWarehousePolicy"("warehouseId", "isVisible", "isEligible");

CREATE INDEX "CityWarehousePolicy_cityId_isVisible_isEligible_idx"
  ON "CityWarehousePolicy"("cityId", "isVisible", "isEligible");

ALTER TABLE "CityWarehousePolicy"
  ADD CONSTRAINT "CityWarehousePolicy_cityId_fkey"
  FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CityWarehousePolicy"
  ADD CONSTRAINT "CityWarehousePolicy_warehouseId_fkey"
  FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 3) City pricing policy (authoritative fee source target)
CREATE TABLE "CityPricingPolicy" (
  "id" SERIAL NOT NULL,
  "cityId" INTEGER NOT NULL,
  "pricingModel" "CityPricingModel" NOT NULL DEFAULT 'FLAT',
  "baseFee" DOUBLE PRECISION NOT NULL,
  "localFee" DOUBLE PRECISION,
  "returnFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "currency" TEXT NOT NULL DEFAULT 'MAD',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "effectiveTo" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CityPricingPolicy_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CityPricingPolicy_cityId_isActive_effectiveFrom_idx"
  ON "CityPricingPolicy"("cityId", "isActive", "effectiveFrom");

ALTER TABLE "CityPricingPolicy"
  ADD CONSTRAINT "CityPricingPolicy_cityId_fkey"
  FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4) Optional warehouse-specific city pricing overrides
CREATE TABLE "CityWarehousePricingOverride" (
  "id" SERIAL NOT NULL,
  "cityId" INTEGER NOT NULL,
  "warehouseId" INTEGER NOT NULL,
  "overrideFee" DOUBLE PRECISION,
  "overrideLocalFee" DOUBLE PRECISION,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CityWarehousePricingOverride_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CityWarehousePricingOverride_cityId_warehouseId_key"
  ON "CityWarehousePricingOverride"("cityId", "warehouseId");

CREATE INDEX "CityWarehousePricingOverride_cityId_isActive_idx"
  ON "CityWarehousePricingOverride"("cityId", "isActive");

CREATE INDEX "CityWarehousePricingOverride_warehouseId_isActive_idx"
  ON "CityWarehousePricingOverride"("warehouseId", "isActive");

ALTER TABLE "CityWarehousePricingOverride"
  ADD CONSTRAINT "CityWarehousePricingOverride_cityId_fkey"
  FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CityWarehousePricingOverride"
  ADD CONSTRAINT "CityWarehousePricingOverride_warehouseId_fkey"
  FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 5) Order pricing provenance fields
ALTER TABLE "Order"
  ADD COLUMN "pricingPolicyId" INTEGER,
  ADD COLUMN "pricingSource" "OrderPricingSource",
  ADD COLUMN "routingDecision" JSONB;

CREATE INDEX "Order_pricingPolicyId_idx" ON "Order"("pricingPolicyId");

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_pricingPolicyId_fkey"
  FOREIGN KEY ("pricingPolicyId") REFERENCES "CityPricingPolicy"("id") ON DELETE SET NULL ON UPDATE CASCADE;
