-- AlterTable
ALTER TABLE "Content"
ADD COLUMN "backgroundColor" TEXT,
ADD COLUMN "bannerImageUrl" TEXT,
ADD COLUMN "bannerIsActive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "bannerLinkUrl" TEXT;

-- CreateIndex
CREATE INDEX "Content_status_bannerIsActive_createdAt_idx" ON "Content"("status", "bannerIsActive", "createdAt");
