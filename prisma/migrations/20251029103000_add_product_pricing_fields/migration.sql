-- Add optional old price and rating fields to products
ALTER TABLE "Product"
  ADD COLUMN "oldPrice" DOUBLE PRECISION,
  ADD COLUMN "ratingStars" INTEGER NOT NULL DEFAULT 0;

-- Create table for seller-specific pricing
CREATE TABLE "ProductSellerPrice" (
  "id" SERIAL PRIMARY KEY,
  "productId" INTEGER NOT NULL,
  "sellerId" TEXT NOT NULL,
  "price" DOUBLE PRECISION NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Enforce uniqueness per product/seller combo
CREATE UNIQUE INDEX "ProductSellerPrice_productId_sellerId_key"
  ON "ProductSellerPrice" ("productId", "sellerId");

-- Foreign keys with cascading deletes to match Prisma schema
ALTER TABLE "ProductSellerPrice"
  ADD CONSTRAINT "ProductSellerPrice_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProductSellerPrice"
  ADD CONSTRAINT "ProductSellerPrice_sellerId_fkey"
  FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
