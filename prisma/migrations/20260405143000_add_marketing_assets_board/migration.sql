-- CreateEnum
CREATE TYPE "MarketingAssetType" AS ENUM ('IMAGE', 'VIDEO');

-- CreateEnum
CREATE TYPE "MarketingAssetStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SellerAssetStatus" AS ENUM ('NONE', 'SAVED', 'IN_PROGRESS', 'COMPLETED');

-- CreateTable
CREATE TABLE "MarketingAsset" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" "MarketingAssetType" NOT NULL,
    "status" "MarketingAssetStatus" NOT NULL DEFAULT 'DRAFT',
    "imageUrl" TEXT,
    "imageKey" TEXT,
    "videoUrl" TEXT,
    "videoEmbedUrl" TEXT,
    "videoThumbnail" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketingAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketingAssetTag" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketingAssetTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketingAssetOnTag" (
    "assetId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarketingAssetOnTag_pkey" PRIMARY KEY ("assetId","tagId")
);

-- CreateTable
CREATE TABLE "SellerAssetInteraction" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "status" "SellerAssetStatus" NOT NULL DEFAULT 'NONE',
    "notes" TEXT,
    "savedAt" TIMESTAMP(3),
    "downloadedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SellerAssetInteraction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MarketingAsset_status_createdAt_idx" ON "MarketingAsset"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "MarketingAsset_createdAt_idx" ON "MarketingAsset"("createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "MarketingAssetTag_name_key" ON "MarketingAssetTag"("name");

-- CreateIndex
CREATE UNIQUE INDEX "MarketingAssetTag_slug_key" ON "MarketingAssetTag"("slug");

-- CreateIndex
CREATE INDEX "MarketingAssetOnTag_tagId_idx" ON "MarketingAssetOnTag"("tagId");

-- CreateIndex
CREATE UNIQUE INDEX "SellerAssetInteraction_sellerId_assetId_key" ON "SellerAssetInteraction"("sellerId", "assetId");

-- CreateIndex
CREATE INDEX "SellerAssetInteraction_sellerId_status_idx" ON "SellerAssetInteraction"("sellerId", "status");

-- CreateIndex
CREATE INDEX "SellerAssetInteraction_assetId_idx" ON "SellerAssetInteraction"("assetId");

-- AddForeignKey
ALTER TABLE "MarketingAsset" ADD CONSTRAINT "MarketingAsset_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingAssetOnTag" ADD CONSTRAINT "MarketingAssetOnTag_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "MarketingAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingAssetOnTag" ADD CONSTRAINT "MarketingAssetOnTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "MarketingAssetTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerAssetInteraction" ADD CONSTRAINT "SellerAssetInteraction_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerAssetInteraction" ADD CONSTRAINT "SellerAssetInteraction_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "MarketingAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
