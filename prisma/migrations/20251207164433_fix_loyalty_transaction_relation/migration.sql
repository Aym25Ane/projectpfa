-- DropIndex
DROP INDEX "LoyaltyTransaction_saleId_key";

-- CreateIndex
CREATE INDEX "LoyaltyTransaction_saleId_idx" ON "LoyaltyTransaction"("saleId");
