-- Canonical city domain foundation for Wave B routing

-- 1) Canonical city table
CREATE TABLE "City" (
  "id" SERIAL NOT NULL,
  "name" TEXT NOT NULL,
  "normalizedName" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "City_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "City_normalizedName_key" ON "City"("normalizedName");
CREATE INDEX "City_isActive_idx" ON "City"("isActive");

-- 2) Company-to-city integration mapping
CREATE TABLE "DeliveryCompanyCity" (
  "id" SERIAL NOT NULL,
  "companyId" INTEGER NOT NULL,
  "cityId" INTEGER NOT NULL,
  "externalCityId" TEXT,
  "externalName" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastSyncedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeliveryCompanyCity_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DeliveryCompanyCity_companyId_cityId_key" ON "DeliveryCompanyCity"("companyId", "cityId");
CREATE INDEX "DeliveryCompanyCity_companyId_isActive_idx" ON "DeliveryCompanyCity"("companyId", "isActive");
CREATE INDEX "DeliveryCompanyCity_cityId_isActive_idx" ON "DeliveryCompanyCity"("cityId", "isActive");

ALTER TABLE "DeliveryCompanyCity"
  ADD CONSTRAINT "DeliveryCompanyCity_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "DeliveryCompany"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DeliveryCompanyCity"
  ADD CONSTRAINT "DeliveryCompanyCity_cityId_fkey"
  FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 3) Extend delivery fees with canonical city linkage
ALTER TABLE "DeliveryFee"
  ADD COLUMN "cityId" INTEGER;

CREATE INDEX "DeliveryFee_cityId_idx" ON "DeliveryFee"("cityId");

ALTER TABLE "DeliveryFee"
  ADD CONSTRAINT "DeliveryFee_cityId_fkey"
  FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 4) Extend orders with destination city snapshot
ALTER TABLE "Order"
  ADD COLUMN "destinationCityId" INTEGER,
  ADD COLUMN "destinationCityName" TEXT;

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_destinationCityId_fkey"
  FOREIGN KEY ("destinationCityId") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 5) Backfill canonical cities from existing delivery fees
WITH normalized_cities AS (
  SELECT
    LOWER(REGEXP_REPLACE(TRIM(df."city"), '\\s+', ' ', 'g')) AS "normalizedName",
    MAX(TRIM(df."city")) AS "name"
  FROM "DeliveryFee" df
  WHERE TRIM(df."city") <> ''
  GROUP BY LOWER(REGEXP_REPLACE(TRIM(df."city"), '\\s+', ' ', 'g'))
)
INSERT INTO "City" ("name", "normalizedName", "isActive", "createdAt", "updatedAt")
SELECT
  nc."name",
  nc."normalizedName",
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM normalized_cities nc
ON CONFLICT ("normalizedName") DO UPDATE
SET
  "name" = EXCLUDED."name",
  "isActive" = true,
  "updatedAt" = CURRENT_TIMESTAMP;

-- 6) Backfill DeliveryFee.cityId from canonical city
UPDATE "DeliveryFee" df
SET "cityId" = c."id"
FROM "City" c
WHERE c."normalizedName" = LOWER(REGEXP_REPLACE(TRIM(df."city"), '\\s+', ' ', 'g'))
  AND df."cityId" IS NULL;

-- 7) Backfill company-city mapping from delivery fees
INSERT INTO "DeliveryCompanyCity" (
  "companyId",
  "cityId",
  "externalCityId",
  "externalName",
  "isActive",
  "lastSyncedAt",
  "createdAt",
  "updatedAt"
)
SELECT DISTINCT ON (df."companyId", df."cityId")
  df."companyId",
  df."cityId",
  df."externalCityId",
  df."city",
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "DeliveryFee" df
WHERE df."companyId" IS NOT NULL
  AND df."cityId" IS NOT NULL
ORDER BY
  df."companyId",
  df."cityId",
  (df."externalCityId" IS NULL),
  df."id" DESC
ON CONFLICT ("companyId", "cityId") DO UPDATE
SET
  "externalCityId" = COALESCE(EXCLUDED."externalCityId", "DeliveryCompanyCity"."externalCityId"),
  "externalName" = COALESCE(EXCLUDED."externalName", "DeliveryCompanyCity"."externalName"),
  "isActive" = true,
  "lastSyncedAt" = CURRENT_TIMESTAMP,
  "updatedAt" = CURRENT_TIMESTAMP;

-- 8) Backfill order destination city snapshot from selected delivery fee
UPDATE "Order" o
SET
  "destinationCityId" = df."cityId",
  "destinationCityName" = df."city"
FROM "DeliveryFee" df
WHERE o."deliveryFeeId" = df."id"
  AND (o."destinationCityId" IS NULL OR o."destinationCityName" IS NULL);
