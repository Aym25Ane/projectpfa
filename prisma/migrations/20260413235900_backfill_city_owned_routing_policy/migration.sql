-- Wave B S2 backfill: seed city-owned routing policy tables from legacy delivery-fee/link data

-- 1) Backfill CityWarehousePolicy
-- Deterministic rule:
-- - Start with default allow rows from warehouse delivery-company city mappings.
-- - Apply explicit legacy visibility rows from DeliveryFeeWarehouse/DeliveryFee.cityId.
-- - When multiple legacy rows conflict for the same city+warehouse, hidden wins (BOOL_AND).
WITH legacy_visibility_rows AS (
  SELECT
    df."cityId" AS "cityId",
    dfw."warehouseId" AS "warehouseId",
    dfw."isVisible" AS "isVisible",
    dfw."isVisible" AS "isEligible"
  FROM "DeliveryFeeWarehouse" dfw
  INNER JOIN "DeliveryFee" df ON df."id" = dfw."deliveryFeeId"
  WHERE df."cityId" IS NOT NULL
),
default_company_rows AS (
  SELECT
    dcc."cityId" AS "cityId",
    w."id" AS "warehouseId",
    true AS "isVisible",
    true AS "isEligible"
  FROM "Warehouse" w
  INNER JOIN "DeliveryCompanyCity" dcc
    ON dcc."companyId" = w."deliveryCompanyId"
   AND dcc."isActive" = true
  INNER JOIN "City" c
    ON c."id" = dcc."cityId"
   AND c."isActive" = true
  WHERE w."deliveryCompanyId" IS NOT NULL
),
merged_rows AS (
  SELECT * FROM legacy_visibility_rows
  UNION ALL
  SELECT * FROM default_company_rows
),
aggregated_policies AS (
  SELECT
    mr."cityId",
    mr."warehouseId",
    BOOL_AND(mr."isVisible") AS "isVisible",
    BOOL_AND(mr."isEligible") AS "isEligible"
  FROM merged_rows mr
  GROUP BY mr."cityId", mr."warehouseId"
)
INSERT INTO "CityWarehousePolicy" (
  "cityId",
  "warehouseId",
  "isVisible",
  "isEligible",
  "priority",
  "createdAt",
  "updatedAt"
)
SELECT
  ap."cityId",
  ap."warehouseId",
  ap."isVisible",
  ap."isEligible",
  0,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM aggregated_policies ap
ON CONFLICT ("cityId", "warehouseId") DO NOTHING;

-- 2) Backfill CityPricingPolicy
-- Deterministic rule:
-- - Base policy row per city prefers INTER_CITY fee, then default-marked row, then lowest id.
-- - Local fee prefers any non-null localFee for that city (fallback to chosen base row localFee).
-- - Do not create a duplicate active city policy if one already exists.
WITH ranked_base_fees AS (
  SELECT
    df."id",
    df."cityId",
    df."fee",
    df."localFee",
    df."returnFee",
    ROW_NUMBER() OVER (
      PARTITION BY df."cityId"
      ORDER BY
        CASE WHEN df."deliveryType" = 'INTER_CITY' THEN 0 ELSE 1 END,
        CASE WHEN df."isDefault" = true THEN 0 ELSE 1 END,
        df."id" ASC
    ) AS rn
  FROM "DeliveryFee" df
  WHERE df."cityId" IS NOT NULL
),
city_local_fee_candidates AS (
  SELECT
    df."cityId",
    MAX(df."localFee") FILTER (WHERE df."localFee" IS NOT NULL) AS "localFee"
  FROM "DeliveryFee" df
  WHERE df."cityId" IS NOT NULL
  GROUP BY df."cityId"
)
INSERT INTO "CityPricingPolicy" (
  "cityId",
  "pricingModel",
  "baseFee",
  "localFee",
  "returnFee",
  "currency",
  "isActive",
  "effectiveFrom",
  "createdAt",
  "updatedAt"
)
SELECT
  rb."cityId",
  'FLAT'::"CityPricingModel",
  rb."fee",
  COALESCE(clf."localFee", rb."localFee"),
  rb."returnFee",
  'MAD',
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM ranked_base_fees rb
LEFT JOIN city_local_fee_candidates clf
  ON clf."cityId" = rb."cityId"
WHERE rb.rn = 1
  AND NOT EXISTS (
    SELECT 1
    FROM "CityPricingPolicy" cpp
    WHERE cpp."cityId" = rb."cityId"
      AND cpp."isActive" = true
  );
