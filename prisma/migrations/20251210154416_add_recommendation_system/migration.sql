-- CreateTable
CREATE TABLE "ProductTrendingScore" (
    "id" SERIAL NOT NULL,
    "warehouseId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "orders7d" INTEGER NOT NULL DEFAULT 0,
    "orders30d" INTEGER NOT NULL DEFAULT 0,
    "quantity7d" INTEGER NOT NULL DEFAULT 0,
    "quantity30d" INTEGER NOT NULL DEFAULT 0,
    "likesCount" INTEGER NOT NULL DEFAULT 0,
    "commentsCount" INTEGER NOT NULL DEFAULT 0,
    "trendScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductTrendingScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerPreferences" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "categoryScores" JSONB NOT NULL DEFAULT '[]',
    "avgOrderValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "priceRangeMin" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "priceRangeMax" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalOrders" INTEGER NOT NULL DEFAULT 0,
    "totalProducts" INTEGER NOT NULL DEFAULT 0,
    "lastOrderAt" TIMESTAMP(3),
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerPreferences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductTrendingScore_warehouseId_trendScore_idx" ON "ProductTrendingScore"("warehouseId", "trendScore" DESC);

-- CreateIndex
CREATE INDEX "ProductTrendingScore_computedAt_idx" ON "ProductTrendingScore"("computedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProductTrendingScore_warehouseId_productId_key" ON "ProductTrendingScore"("warehouseId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "SellerPreferences_sellerId_key" ON "SellerPreferences"("sellerId");

-- AddForeignKey
ALTER TABLE "ProductTrendingScore" ADD CONSTRAINT "ProductTrendingScore_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductTrendingScore" ADD CONSTRAINT "ProductTrendingScore_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerPreferences" ADD CONSTRAINT "SellerPreferences_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
