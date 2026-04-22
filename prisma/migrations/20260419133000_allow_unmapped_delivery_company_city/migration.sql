-- Allow storing provider cities that are not yet mapped to canonical City.
ALTER TABLE "DeliveryCompanyCity"
  ALTER COLUMN "cityId" DROP NOT NULL;
