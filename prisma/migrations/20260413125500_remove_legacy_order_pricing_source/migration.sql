-- Remove legacy pricing source enum value now that city-owned policy is authoritative
-- Guarded for environments where this enum does not exist yet.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'OrderPricingSource'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'OrderPricingSource_old'
  ) THEN
    ALTER TYPE "OrderPricingSource" RENAME TO "OrderPricingSource_old";
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'OrderPricingSource'
  ) THEN
    CREATE TYPE "OrderPricingSource" AS ENUM (
      'CITY_POLICY',
      'CITY_WAREHOUSE_OVERRIDE'
    );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'Order'
      AND column_name = 'pricingSource'
  ) THEN
    ALTER TABLE "Order"
      ALTER COLUMN "pricingSource" TYPE "OrderPricingSource"
      USING (
        CASE
          WHEN "pricingSource" IS NULL THEN NULL
          WHEN "pricingSource"::text = 'LEGACY_DELIVERY_FEE' THEN 'CITY_POLICY'::"OrderPricingSource"
          ELSE "pricingSource"::text::"OrderPricingSource"
        END
      );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'OrderPricingSource_old'
  ) THEN
    DROP TYPE "OrderPricingSource_old";
  END IF;
END $$;
