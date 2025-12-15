-- Remove landing page tables added on feature branch to eliminate Prisma drift
-- Safe for main branch: drops only the temporary landing page schema objects

-- Drop Order column/constraint referencing landing pages
ALTER TABLE "Order" DROP CONSTRAINT IF EXISTS "Order_landingPageId_fkey";
ALTER TABLE "Order" DROP COLUMN IF EXISTS "landingPageId";

-- Drop landing page tables (cascades remove dependent indexes/fks)
DROP TABLE IF EXISTS "LandingPageOrder" CASCADE;
DROP TABLE IF EXISTS "SellerLandingPage" CASCADE;

-- Drop enums created for landing pages
DROP TYPE IF EXISTS "LandingPageOrderStatus";
DROP TYPE IF EXISTS "LandingPageTemplate";
